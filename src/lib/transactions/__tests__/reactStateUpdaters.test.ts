import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

// Execute the actual TSX callbacks without mounting the pages or importing their
// network clients. This keeps the regression checks independent of a database.
function sourceFile(path: string): ts.SourceFile {
  return ts.createSourceFile(path, readFileSync(resolve(process.cwd(), path), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
}

function findNode<T extends ts.Node>(source: ts.Node, predicate: (node: ts.Node) => node is T): T {
  let result: T | undefined;
  function visit(node: ts.Node): void {
    if (result) return;
    if (predicate(node)) result = node;
    else ts.forEachChild(node, visit);
  }
  visit(source);
  if (!result) throw new Error('Expected state callback was not found');
  return result;
}

function evaluate<T>(expression: string, context: Record<string, unknown>): T {
  const compiled = ts.transpileModule(`(${expression})`, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  }).outputText;
  return runInNewContext(compiled, context) as T;
}

interface ChatMessage {
  role: string;
  content: string;
}

type Updater<T> = (previous: T) => T;

function queueChatChunk() {
  const source = sourceFile('src/components/analytics/AIChatPanel.tsx');
  const branch = findNode(source, (node): node is ts.IfStatement =>
    ts.isIfStatement(node) && node.expression.getText(source) === "data.type === 'chunk'"
  );
  const queued: Updater<ChatMessage[]>[] = [];
  const context = {
    aiText: 'Hello ',
    isFirstChunk: false,
    data: { content: 'world' },
    setMessages: (updater: Updater<ChatMessage[]>) => queued.push(updater),
  };
  evaluate<() => void>(`() => ${branch.thenStatement.getText(source)}`, context)();
  const update = queued[0];
  if (!update) throw new Error('Streaming chunk did not queue a message update');
  return { context, update };
}

describe('AI streaming state', () => {
  it('replaces the last message without mutating previous state under replay', () => {
    const { update } = queueChatChunk();
    const first = Object.freeze({ role: 'user', content: 'Question' });
    const last = Object.freeze({ role: 'assistant', content: '' });
    const previous = Object.freeze([first, last]) as unknown as ChatMessage[];
    const next = update(previous);
    expect(next).toEqual([first, { role: 'assistant', content: 'Hello world' }]);
    expect(next[0]).toBe(first);
    expect(next[1]).not.toBe(last);
    expect(last.content).toBe('');
    expect(update(previous)).toEqual(next);
  });

  it('captures each chunk content before React runs its queued updater', () => {
    const { context, update } = queueChatChunk();
    context.aiText = 'A later chunk';
    expect(update([{ role: 'assistant', content: '' }])[0]?.content).toBe('Hello world');
  });

  it('handles an empty message list', () => {
    expect(queueChatChunk().update([])).toEqual([]);
  });
});

describe('transaction summary formatting', () => {
  it.each([[100, '+'], [-100, '-'], [0, '']] as const)('uses the configured formatter for %s', (amount, sign) => {
    const source = sourceFile('app/(app)/transactions/page.tsx');
    const declaration = findNode(source, (node): node is ts.VariableDeclaration =>
      ts.isVariableDeclaration(node) && node.name.getText(source) === 'formatNetTotal'
    );
    const initializer = declaration.initializer;
    if (!initializer || !ts.isCallExpression(initializer) || !initializer.arguments[0]) {
      throw new Error('Summary formatter must have a callback');
    }
    const formatCurrency = jest.fn((value: number) => `configured:${value}`);
    const format = evaluate<(value: number) => string>(initializer.arguments[0].getText(source), { formatCurrency });
    expect(format(amount)).toBe(`${sign}configured:${Math.abs(amount)}`);
    expect(formatCurrency).toHaveBeenCalledWith(Math.abs(amount));
  });
});

const selectionPages = ['app/(app)/transactions/page.tsx', 'app/(app)/accounts/[id]/page.tsx'];

function selectionHandler(path: string, selected: Set<string>) {
  const source = sourceFile(path);
  const declaration = findNode(source, (node): node is ts.VariableDeclaration =>
    ts.isVariableDeclaration(node) && node.name.getText(source) === 'handleSelectRecord'
  );
  const initializer = declaration.initializer;
  if (!initializer || !ts.isCallExpression(initializer) || !initializer.arguments[0]) {
    throw new Error('Selection handler must have a callback');
  }
  const queued: Updater<Set<string>>[] = [];
  const setIsGlobalSelectAll = jest.fn();
  const handle = evaluate<(id: string) => void>(initializer.arguments[0].getText(source), {
    selectedTransactionIds: selected,
    setSelectedTransactionIds: (update: Updater<Set<string>>) => queued.push(update),
    setIsGlobalSelectAll,
    Set,
  });
  return { handle, queued, setIsGlobalSelectAll };
}

describe.each(selectionPages)('record selection in %s', (path) => {
  it('clears global selection at event time, never inside a replayed updater', () => {
    const previous = new Set(['one', 'two']);
    const { handle, queued, setIsGlobalSelectAll } = selectionHandler(path, previous);
    handle('one');
    expect(setIsGlobalSelectAll).toHaveBeenCalledTimes(1);
    expect(setIsGlobalSelectAll).toHaveBeenCalledWith(false);
    const update = queued[0];
    if (!update) throw new Error('No selection update');
    expect(update(previous)).toEqual(new Set(['two']));
    expect(update(previous)).toEqual(new Set(['two']));
    expect(previous).toEqual(new Set(['one', 'two']));
    expect(setIsGlobalSelectAll).toHaveBeenCalledTimes(1);
  });

  it('adds a record without clearing global selection or mutating the input', () => {
    const previous = new Set(['one']);
    const { handle, queued, setIsGlobalSelectAll } = selectionHandler(path, previous);
    handle('two');
    const update = queued[0];
    if (!update) throw new Error('No selection update');
    expect(update(previous)).toEqual(new Set(['one', 'two']));
    expect(previous).toEqual(new Set(['one']));
    expect(setIsGlobalSelectAll).not.toHaveBeenCalled();
  });
});

interface ActivePeriod {
  type: string;
  year?: number;
  month?: number;
}

function periodEffect(period: ActivePeriod) {
  const source = sourceFile('src/components/period/PeriodRangeSelector.tsx');
  const effect = findNode(source, (node): node is ts.CallExpression =>
    ts.isCallExpression(node) && node.expression.getText(source) === 'useEffect' &&
    (node.arguments[0]?.getText(source).includes('resolvedActivePeriod.type') ?? false)
  );
  const callback = effect.arguments[0];
  if (!callback) throw new Error('No period effect');
  const setVisibleYear = jest.fn();
  const setVisibleMonth = jest.fn();
  const run = evaluate<() => void>(callback.getText(source), {
    resolvedActivePeriod: period,
    visibleYear: 2040,
    setVisibleYear,
    setVisibleMonth,
  });
  return { run, setVisibleYear, setVisibleMonth, dependencies: effect.arguments[1]?.getText(source) };
}

describe('period synchronization effect', () => {
  it('does not rerun when the user navigates the visible year', () => {
    expect(periodEffect({ type: 'month', month: 0 }).dependencies).not.toMatch(/\bvisibleYear\b/);
  });

  it('preserves the latest visible year when a month has no explicit year', () => {
    const { run, setVisibleYear, setVisibleMonth } = periodEffect({ type: 'month', month: 0 });
    run();
    const update = setVisibleYear.mock.calls[0]?.[0] as number | Updater<number>;
    expect(typeof update).toBe('function');
    if (typeof update !== 'function') throw new Error('Fallback must use current state');
    expect(update(2090)).toBe(2090);
    expect(update(2090)).toBe(2090);
    expect(setVisibleMonth).toHaveBeenCalledWith(0);
  });

  it('synchronizes an explicitly selected month and year', () => {
    const { run, setVisibleYear, setVisibleMonth } = periodEffect({ type: 'month', month: 6, year: 2028 });
    run();
    const update = setVisibleYear.mock.calls[0]?.[0] as number | Updater<number>;
    expect(typeof update === 'function' ? update(2090) : update).toBe(2028);
    expect(setVisibleMonth).toHaveBeenCalledWith(6);
  });

  it('synchronizes a year selection and leaves custom selection untouched', () => {
    const selected = periodEffect({ type: 'year', year: 2029 });
    selected.run();
    expect(selected.setVisibleYear).toHaveBeenCalledWith(2029);
    expect(selected.setVisibleMonth).not.toHaveBeenCalled();
    const custom = periodEffect({ type: 'custom' });
    custom.run();
    expect(custom.setVisibleYear).not.toHaveBeenCalled();
    expect(custom.setVisibleMonth).not.toHaveBeenCalled();
  });
});
