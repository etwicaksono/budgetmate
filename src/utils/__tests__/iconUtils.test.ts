/**
 * Characterization tests for the shared icon resolvers (backlog #20).
 *
 * The real `react-icons/fa` namespace is used, extended (via jest.mock) with
 * adversarial exports so the different lookup policies stay distinguishable:
 *  - `FaNotAFunction`  — truthy but NOT a function,
 *  - `FaZero`          — falsy,
 *  - `FaIconContext`   — a mocked non-icon export to pin the existing picker
 *                        exclusion (not exported by the installed package).
 * Prototype keys (`constructor`, `toString`, `__proto__`) are probed because
 * several resolvers deliberately use a raw lookup.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as ts from 'typescript';
import * as FaIcons from 'react-icons/fa';
import type { IconType } from 'react-icons';
import {
  getAccountIconComponent,
  getAllFaIconNames,
  getDashboardAccountIconComponent,
  getIconComponent,
  getLegacyFaIconComponent,
  resolveFaIconComponent,
  resolveLegacyFaIconComponent,
} from '../iconUtils';

jest.mock('react-icons/fa', () => ({
  ...jest.requireActual('react-icons/fa'),
  FaNotAFunction: 'not-a-component',
  FaZero: 0,
  FaIconContext: { fixtureContext: true },
}));

type MaybeIcon = IconType | string | number | undefined;
const raw = (name: string): MaybeIcon => (FaIcons as unknown as Record<string, MaybeIcon>)[name];

const ADVERSARIAL_NAMES = ['', 'unknown', 'constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'FaNotAFunction', 'FaZero', 'FaIconContext', '0', 'length'];

// Literal reference implementations copied from the ORIGINAL call sites; the
// shared helpers must stay equivalent for every real key and adversarial name.
const ACCOUNT_ICON_MAP: Record<string, IconType> = {
  FaWallet: FaIcons.FaWallet,
  FaUniversity: FaIcons.FaUniversity,
  FaPiggyBank: FaIcons.FaPiggyBank,
  FaCreditCard: FaIcons.FaCreditCard,
  FaMoneyBillWave: FaIcons.FaMoneyBillWave,
  FaChartLine: FaIcons.FaChartLine,
  FaGift: FaIcons.FaGift,
  FaShieldAlt: FaIcons.FaShieldAlt,
  FaHandHoldingUsd: FaIcons.FaHandHoldingUsd,
  FaHome: FaIcons.FaHome,
  FaExclamationTriangle: FaIcons.FaExclamationTriangle,
};
const ACCOUNT_MAP_NAMES = Object.keys(ACCOUNT_ICON_MAP);
const referenceAccountIcon = (name: string): IconType => ACCOUNT_ICON_MAP[name] || FaIcons.FaWallet;
const referenceDashboardIcon = (name: string): IconType => {
  switch (name) {
    case 'FaWallet':
      return FaIcons.FaWallet;
    case 'FaUniversity':
      return FaIcons.FaUniversity;
    case 'FaPiggyBank':
      return FaIcons.FaPiggyBank;
    default:
      return FaIcons.FaWallet;
  }
};
const referenceLegacy = (iconKey: string, fallback: IconType): IconType => {
  const IconComponent = (FaIcons as Record<string, IconType>)[iconKey];
  return IconComponent || fallback;
};
const referenceChecked = (iconName?: string | null): IconType | undefined => {
  if (!iconName) return undefined;
  if (!Object.hasOwn(FaIcons, iconName)) return undefined;
  const maybeIcon = (FaIcons as Record<string, IconType>)[iconName];
  return typeof maybeIcon === 'function' ? maybeIcon : undefined;
};
const referenceHook = (iconName?: string | null): IconType | undefined => {
  if (!iconName) return undefined;
  const iconsLibrary = FaIcons as unknown as Record<string, IconType>;
  return iconsLibrary[iconName];
};

describe('existing API (baseline)', () => {
  test('getIconComponent returns the checked namespace icon and FaGift otherwise', () => {
    expect(getIconComponent('FaWallet')).toBe(FaIcons.FaWallet);
    expect(getIconComponent('FaPizzaSlice')).toBe(FaIcons.FaPizzaSlice);
    expect(getIconComponent('not-an-icon')).toBe(FaIcons.FaGift);
    expect(getIconComponent('FaNotAFunction')).toBe(FaIcons.FaGift);
    expect(getIconComponent('FaZero')).toBe(FaIcons.FaGift);
    expect(getIconComponent('FaIconContext')).toBe(FaIcons.FaGift);
  });

  test('getAllFaIconNames lists every Fa* export except FaIconContext', () => {
    const reference = Object.keys(FaIcons).filter((key) => key.startsWith('Fa') && key !== 'FaIconContext');

    expect(getAllFaIconNames()).toEqual(reference);
    expect(getAllFaIconNames()).toContain('FaWallet');
    expect(getAllFaIconNames()).toContain('FaZero');
    expect(getAllFaIconNames()).toContain('FaNotAFunction');
    expect(getAllFaIconNames()).not.toContain('FaIconContext');
    expect(getAllFaIconNames().every((key) => key.startsWith('Fa'))).toBe(true);
    // The mocked adversarial exports are part of the namespace the resolvers see.
    expect(raw('FaNotAFunction')).toBe('not-a-component');
    expect(raw('FaZero')).toBe(0);
  });
});

describe('getIconComponent with fallback and preferred options (AccountForm policy)', () => {
  const alternateWallet: IconType = (() => null) as unknown as IconType;
  const preferred = [
    { value: 'FaWallet', icon: alternateWallet },
    { value: 'FaUniversity', icon: FaIcons.FaUniversity },
  ];

  test('a preferred option wins over the namespace even when the name is a valid icon', () => {
    expect(getIconComponent('FaWallet', FaIcons.FaWallet, preferred)).toBe(alternateWallet);
    expect(getIconComponent('FaWallet', FaIcons.FaWallet, preferred)).not.toBe(FaIcons.FaWallet);
  });

  test('a name outside the preferred list resolves through the checked namespace', () => {
    expect(getIconComponent('FaPizzaSlice', FaIcons.FaWallet, preferred)).toBe(FaIcons.FaPizzaSlice);
    expect(getIconComponent('FaUniversity', FaIcons.FaWallet, [])).toBe(FaIcons.FaUniversity);
  });

  test('an unknown or non-function name resolves to the supplied fallback (FaWallet for accounts)', () => {
    expect(getIconComponent('not-an-icon', FaIcons.FaWallet, preferred)).toBe(FaIcons.FaWallet);
    expect(getIconComponent('FaNotAFunction', FaIcons.FaWallet, preferred)).toBe(FaIcons.FaWallet);
    expect(getIconComponent('FaZero', FaIcons.FaWallet, preferred)).toBe(FaIcons.FaWallet);
    expect(getIconComponent('', FaIcons.FaWallet, preferred)).toBe(FaIcons.FaWallet);
  });

  test('without a fallback the default stays FaGift and without preferred options the namespace is checked', () => {
    expect(getIconComponent('not-an-icon')).toBe(FaIcons.FaGift);
    expect(getIconComponent('FaWallet')).toBe(FaIcons.FaWallet);
  });
});

describe('getAccountIconComponent (accounts list + detail pages)', () => {
  test('maps exactly the eleven fixed names to their components', () => {
    for (const name of ACCOUNT_MAP_NAMES) {
      expect(getAccountIconComponent(name)).toBe(ACCOUNT_ICON_MAP[name]);
    }
    expect(ACCOUNT_MAP_NAMES).toHaveLength(11);
  });

  test('every other name, including valid icons of other domains, falls back to FaWallet', () => {
    for (const name of ['FaPizzaSlice', 'FaSearch', 'FaChartPie', 'not-an-icon', '']) {
      expect(getAccountIconComponent(name)).toBe(FaIcons.FaWallet);
    }
  });

  test('keeps the raw plain-object lookup quirks (prototype keys are truthy and returned as-is)', () => {
    // `iconMap[name] || FaWallet` — no hasOwn guard, so these are the inherited values.
    expect(getAccountIconComponent('constructor')).toBe(Object);
    expect(getAccountIconComponent('toString')).toBe(Object.prototype.toString);
    expect(getAccountIconComponent('__proto__')).toBe(Object.prototype);
    expect(getAccountIconComponent('hasOwnProperty')).toBe(Object.prototype.hasOwnProperty);
  });

  test('is equivalent to the original literal map for every real key and adversarial name', () => {
    const names = [...getAllFaIconNames(), ...ADVERSARIAL_NAMES];
    const mismatches = names.filter((name) => getAccountIconComponent(name) !== referenceAccountIcon(name));
    expect(mismatches).toEqual([]);
  });
});

describe('getDashboardAccountIconComponent (dashboard cards)', () => {
  test('maps ONLY Wallet / University / PiggyBank to themselves', () => {
    expect(getDashboardAccountIconComponent('FaWallet')).toBe(FaIcons.FaWallet);
    expect(getDashboardAccountIconComponent('FaUniversity')).toBe(FaIcons.FaUniversity);
    expect(getDashboardAccountIconComponent('FaPiggyBank')).toBe(FaIcons.FaPiggyBank);
  });

  test('every other name — valid icons, prototype keys, empty — becomes FaWallet', () => {
    const names = ['FaGift', 'FaMoneyBillWave', 'FaCreditCard', 'FaChartLine', 'FaPizzaSlice', 'constructor', 'toString', '__proto__', 'not-an-icon', ''];
    for (const name of names) {
      expect(getDashboardAccountIconComponent(name)).toBe(FaIcons.FaWallet);
    }
  });

  test('is equivalent to the original switch for every real key and adversarial name', () => {
    const names = [...getAllFaIconNames(), ...ADVERSARIAL_NAMES];
    expect(names.filter((name) => getDashboardAccountIconComponent(name) !== referenceDashboardIcon(name))).toEqual([]);
  });
});

describe('getLegacyFaIconComponent (raw lookup, no validation)', () => {
  test('returns the raw namespace value for a valid icon and the fallback otherwise', () => {
    expect(getLegacyFaIconComponent('FaWallet')).toBe(FaIcons.FaWallet);
    expect(getLegacyFaIconComponent('not-an-icon')).toBe(FaIcons.FaGift);
    expect(getLegacyFaIconComponent('not-an-icon', FaIcons.FaWallet)).toBe(FaIcons.FaWallet);
    expect(getLegacyFaIconComponent('')).toBe(FaIcons.FaGift);
  });

  test('preserves truthy non-function and prototype results instead of validating them', () => {
    expect(getLegacyFaIconComponent('FaNotAFunction')).toBe('not-a-component');
    expect(getLegacyFaIconComponent('FaZero')).toBe(FaIcons.FaGift);
    expect(getLegacyFaIconComponent('constructor')).toBe(Object);
    expect(getLegacyFaIconComponent('toString')).toBe(Object.prototype.toString);
  });

  test('is equivalent to the original raw lookup for every real key and adversarial name', () => {
    const names = [...getAllFaIconNames(), ...ADVERSARIAL_NAMES];
    expect(names.filter((name) => getLegacyFaIconComponent(name) !== referenceLegacy(name, FaIcons.FaGift))).toEqual([]);
    expect(names.filter((name) => getLegacyFaIconComponent(name, FaIcons.FaWallet) !== referenceLegacy(name, FaIcons.FaWallet))).toEqual([]);
  });
});

describe('resolveFaIconComponent (checked, optional)', () => {
  test('returns a real icon and undefined for absent, non-function, falsy and prototype names', () => {
    expect(resolveFaIconComponent('FaWallet')).toBe(FaIcons.FaWallet);
    const names = [undefined, null, '', 'not-an-icon', 'FaNotAFunction', 'FaZero', 'constructor', 'toString', '__proto__', 'FaIconContext'];
    for (const name of names) {
      expect(resolveFaIconComponent(name)).toBeUndefined();
    }
  });

  test('is equivalent to the original hasOwn + typeof lookup for every real key and adversarial name', () => {
    const names = [...getAllFaIconNames(), ...ADVERSARIAL_NAMES];
    expect(names.filter((name) => resolveFaIconComponent(name) !== referenceChecked(name))).toEqual([]);
  });
});

// This legacy component currently has no route consumer. Pin its call-site
// binding statically; helper tests above cover the actual lookup semantics.
// This is not a mounted-component or browser test.
test('BudgetAccountFilter explicitly binds the raw resolver to Wallet fallback', () => {
  const filename = resolve(__dirname, '../../../app/(app)/budgets/_components/BudgetAccountFilter.tsx');
  const source = ts.createSourceFile(filename, readFileSync(filename, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let alias: string | undefined;
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier) || statement.moduleSpecifier.text !== '@/utils/iconUtils') continue;
    const bindings = statement.importClause?.namedBindings;
    if (bindings && ts.isNamedImports(bindings)) {
      alias = bindings.elements.find(element => (element.propertyName ?? element.name).text === 'getLegacyFaIconComponent')?.name.text;
    }
  }
  expect(alias).toBeDefined();
  let call: ts.CallExpression | undefined;
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === alias) call = node;
    ts.forEachChild(node, visit);
  };
  visit(source);
  expect(call).toBeDefined();
  const fallback = call?.arguments[1];
  expect(fallback && ts.isIdentifier(fallback) ? fallback.text : undefined).toBe('FaWallet');
});

describe('resolveLegacyFaIconComponent (hook shape, raw)', () => {
  test('returns the raw namespace value for a name and undefined for falsy names', () => {
    expect(resolveLegacyFaIconComponent('FaWallet')).toBe(FaIcons.FaWallet);
    expect(resolveLegacyFaIconComponent('')).toBeUndefined();
    expect(resolveLegacyFaIconComponent(undefined)).toBeUndefined();
    expect(resolveLegacyFaIconComponent(null)).toBeUndefined();
    expect(resolveLegacyFaIconComponent('not-an-icon')).toBeUndefined();
  });

  test('does NOT validate: truthy non-function values and prototype values pass through', () => {
    expect(resolveLegacyFaIconComponent('FaNotAFunction')).toBe('not-a-component');
    expect(resolveLegacyFaIconComponent('constructor')).toBe(Object);
    expect(resolveLegacyFaIconComponent('toString')).toBe(Object.prototype.toString);
    // A falsy own value is still returned as-is by the raw lookup.
    expect(resolveLegacyFaIconComponent('FaZero')).toBe(0);
  });

  test('is equivalent to the original hook lookup for every real key and adversarial name', () => {
    const names = [...getAllFaIconNames(), ...ADVERSARIAL_NAMES];
    expect(names.filter((name) => resolveLegacyFaIconComponent(name) !== referenceHook(name))).toEqual([]);
  });
});
