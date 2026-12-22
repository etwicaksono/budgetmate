/**
 * Per-entity write steps for the backup import route.
 *
 * Each function is the body of one `prisma.$transaction` chunk from
 * `app/api/v1/backup/import/route.ts`, moved verbatim. The route still owns
 * the `$transaction` call, the chunk loops and the SSE events; these helpers
 * only receive the transaction client plus the state shared across chunks
 * (`ImportContext`, passed by reference).
 */

import type { Prisma } from '@prisma/client';
import { SavedFilterContext } from '@prisma/client';
import { createId } from '@paralleldrive/cuid2';
import { remapSavedFilterReferences, resolveAnalyticFlag } from '@/lib/api/backupImport';
import type { ResolvedId } from '@/lib/api/backupImport';
import type { Counter, EntityKey } from '@/lib/api/backupImportProgress';
import type { BackupData } from '@/lib/validation/backupSchemas';

type Tx = Prisma.TransactionClient;

type Accounts = BackupData['data']['accounts'];
type Categories = BackupData['data']['categories'];
type CategoryBudgets = BackupData['data']['categoryBudgets'];
type Debts = BackupData['data']['debts'];
type Labels = BackupData['data']['labels'];
type Transfers = BackupData['data']['transfers'];
type Transactions = BackupData['data']['transactions'];
type TransactionLabels = BackupData['data']['transactionLabels'];
type DebtLabels = BackupData['data']['debtLabels'];
type SavedFilters = BackupData['data']['savedFilters'];

/** State the import route owns and every step mutates/reads by reference. */
export interface ImportContext {
  userId: string;
  /** ID mapping tables (maintained across chunks; key = backup ID, value = DB ID). */
  accountIdMap: Map<string, string>;
  categoryIdMap: Map<string, string>;
  debtIdMap: Map<string, string>;
  labelIdMap: Map<string, string>;
  transferIdMap: Map<string, string>;
  transactionIdMap: Map<string, string>;
  /** Per-entity outcome counters. */
  counters: Record<EntityKey, Counter>;
  /** Binds the shared resolver to the route's ID factory. */
  resolveId: (backupId: string, owners: Map<string, string>, userId: string) => ResolvedId;
}

/** Step 1: Replace mode — delete existing data. */
export async function clearUserData(tx: Tx, userId: string): Promise<void> {
  await tx.transactionLabel.deleteMany({
    where: { transaction: { user_id: userId } },
  });
  await tx.debtLabel.deleteMany({
    where: { debt: { user_id: userId } },
  });
  await tx.transaction.deleteMany({ where: { user_id: userId } });
  await tx.transfer.deleteMany({ where: { user_id: userId } });
  await tx.debt.deleteMany({ where: { user_id: userId } });
  await tx.categoryBudget.deleteMany({
    where: { category: { user_id: userId } },
  });
  await tx.label.deleteMany({ where: { user_id: userId } });
  await tx.category.deleteMany({ where: { user_id: userId } });
  await tx.account.deleteMany({ where: { user_id: userId } });
  await tx.savedFilter.deleteMany({ where: { user_id: userId } });
}

/** Step 2: Import Accounts. */
export async function importAccountsChunk(tx: Tx, chunk: Accounts, ctx: ImportContext): Promise<void> {
  const { userId, accountIdMap, counters, resolveId } = ctx;

  const rows = await tx.account.findMany({
    where: { id: { in: chunk.map((a) => a.id) } },
    select: { id: true, user_id: true },
  });
  const owners = new Map(rows.map((r) => [r.id, r.user_id] as const));

  for (const account of chunk) {
    const { update, id } = resolveId(account.id, owners, userId);
    const fields = {
      name: account.name,
      account_type: account.account_type,
      initial_balance: account.initial_balance,
      icon: account.icon,
      color: account.color,
      is_active: account.is_active,
      is_included_in_total: account.is_included_in_total,
      order: account.order ?? 0,
    };

    if (update) {
      await tx.account.update({
        where: { id },
        // Backups only carry live rows, so a locally soft-deleted account
        // present in the file is meant to come back.
        data: { ...fields, deleted_at: null },
      });
      counters.accounts.updated++;
    } else {
      await tx.account.create({
        data: { id, user_id: userId, ...fields },
      });
      counters.accounts.created++;
    }
    accountIdMap.set(account.id, id);
  }
}

/**
 * Step 3: Import Categories.
 * `withParent` is false for root categories and true for children (imported
 * after roots so parents resolve).
 */
export async function importCategoriesChunk(
  tx: Tx,
  chunk: Categories,
  withParent: boolean,
  ctx: ImportContext
): Promise<void> {
  const { userId, categoryIdMap, counters, resolveId } = ctx;

  const rows = await tx.category.findMany({
    where: { id: { in: chunk.map((c) => c.id) } },
    select: { id: true, user_id: true },
  });
  const owners = new Map(rows.map((r) => [r.id, r.user_id] as const));

  for (const category of chunk) {
    const { update, id } = resolveId(category.id, owners, userId);
    const fields = {
      name: category.name,
      // Preserve 'both' — the previous income/expense ternary silently
      // downgraded it to 'expense' and broke analytic_flag handling.
      type: category.type,
      nature: category.nature,
      analytic_flag: resolveAnalyticFlag(category),
      icon: category.icon,
      color: category.color ?? null,
      is_active: category.is_active,
      ...(withParent
        ? { parent_id: categoryIdMap.get(category.parent_id!) ?? null }
        : {}),
    };

    if (update) {
      await tx.category.update({ where: { id }, data: fields });
      counters.categories.updated++;
    } else {
      await tx.category.create({ data: { id, user_id: userId, ...fields } });
      counters.categories.created++;
    }
    categoryIdMap.set(category.id, id);
  }
}

/** Step 4: Import Category Budgets. */
export async function importCategoryBudgetsChunk(
  tx: Tx,
  chunk: CategoryBudgets,
  ctx: ImportContext
): Promise<void> {
  const { categoryIdMap, counters } = ctx;

  const takenRows = await tx.categoryBudget.findMany({
    where: { id: { in: chunk.map((cb) => cb.id) } },
    select: { id: true },
  });
  const takenIds = new Set(takenRows.map((r) => r.id));

  for (const cb of chunk) {
    const newCategoryId = categoryIdMap.get(cb.category_id);

    if (!newCategoryId) {
      counters.categoryBudgets.skipped++;
      continue;
    }

    const amounts = {
      basic_monthly_amount: cb.basic_monthly_amount,
      extend_monthly_amount: cb.extend_monthly_amount,
      basic_annual_amount: cb.basic_annual_amount,
      extend_annual_amount: cb.extend_annual_amount,
    };

    const existing = await tx.categoryBudget.findUnique({
      where: { category_id: newCategoryId },
      select: { id: true },
    });

    if (existing) {
      await tx.categoryBudget.update({
        where: { category_id: newCategoryId },
        data: amounts,
      });
      counters.categoryBudgets.updated++;
    } else {
      await tx.categoryBudget.create({
        data: {
          id: takenIds.has(cb.id) ? createId() : cb.id,
          category_id: newCategoryId,
          ...amounts,
        },
      });
      counters.categoryBudgets.created++;
    }
  }
}

/** Step 5: Import Debts. */
export async function importDebtsChunk(tx: Tx, chunk: Debts, ctx: ImportContext): Promise<void> {
  const { userId, accountIdMap, debtIdMap, counters, resolveId } = ctx;

  const rows = await tx.debt.findMany({
    where: { id: { in: chunk.map((d) => d.id) } },
    select: { id: true, user_id: true },
  });
  const owners = new Map(rows.map((r) => [r.id, r.user_id] as const));

  for (const debt of chunk) {
    const newAccountId = accountIdMap.get(debt.account_id);

    if (!newAccountId) {
      counters.debts.skipped++;
      continue;
    }

    const { update, id } = resolveId(debt.id, owners, userId);
    const fields = {
      date: new Date(debt.date),
      type: debt.type,
      account_id: newAccountId,
      counterparty: debt.counterparty,
      description: debt.description ?? null,
      status: debt.status,
    };

    if (update) {
      await tx.debt.update({ where: { id }, data: fields });
      counters.debts.updated++;
    } else {
      await tx.debt.create({ data: { id, user_id: userId, ...fields } });
      counters.debts.created++;
    }
    debtIdMap.set(debt.id, id);
  }
}

/** Step 6: Import Labels. */
export async function importLabelsChunk(tx: Tx, chunk: Labels, ctx: ImportContext): Promise<void> {
  const { userId, labelIdMap, counters, resolveId } = ctx;

  const rows = await tx.label.findMany({
    where: { id: { in: chunk.map((l) => l.id) } },
    select: { id: true, user_id: true },
  });
  const owners = new Map(rows.map((r) => [r.id, r.user_id] as const));

  for (const label of chunk) {
    const { update, id } = resolveId(label.id, owners, userId);
    const fields = { name: label.name, color: label.color };

    if (update) {
      await tx.label.update({ where: { id }, data: fields });
      counters.labels.updated++;
    } else {
      await tx.label.create({ data: { id, user_id: userId, ...fields } });
      counters.labels.created++;
    }
    labelIdMap.set(label.id, id);
  }
}

/** Step 7: Import Transfers. */
export async function importTransfersChunk(
  tx: Tx,
  chunk: Transfers,
  ctx: ImportContext
): Promise<void> {
  const { userId, accountIdMap, transferIdMap, counters, resolveId } = ctx;

  const rows = await tx.transfer.findMany({
    where: { id: { in: chunk.map((t) => t.id) } },
    select: { id: true, user_id: true },
  });
  const owners = new Map(rows.map((r) => [r.id, r.user_id] as const));

  for (const transfer of chunk) {
    const newFromAccountId = accountIdMap.get(transfer.from_account);
    const newToAccountId = accountIdMap.get(transfer.to_account);

    if (!newFromAccountId || !newToAccountId) {
      counters.transfers.skipped++;
      continue;
    }

    const { update, id } = resolveId(transfer.id, owners, userId);
    const fields = {
      date: new Date(transfer.date),
      from_account: newFromAccountId,
      to_account: newToAccountId,
      amount: transfer.amount,
      description: transfer.description ?? null,
    };

    if (update) {
      await tx.transfer.update({ where: { id }, data: fields });
      counters.transfers.updated++;
    } else {
      await tx.transfer.create({ data: { id, user_id: userId, ...fields } });
      counters.transfers.created++;
    }
    transferIdMap.set(transfer.id, id);
  }
}

/** Step 8: Import Transactions. */
export async function importTransactionsChunk(
  tx: Tx,
  chunk: Transactions,
  ctx: ImportContext
): Promise<void> {
  const { userId, accountIdMap, categoryIdMap, transferIdMap, debtIdMap, transactionIdMap, counters, resolveId } = ctx;

  const rows = await tx.transaction.findMany({
    where: { id: { in: chunk.map((t) => t.id) } },
    select: { id: true, user_id: true },
  });
  const owners = new Map(rows.map((r) => [r.id, r.user_id] as const));

  for (const transaction of chunk) {
    const newAccountId = accountIdMap.get(transaction.account_id);

    if (!newAccountId) {
      counters.transactions.skipped++;
      continue;
    }

    const newCategoryId = transaction.category_id
      ? categoryIdMap.get(transaction.category_id)
      : null;
    const newTransferId = transaction.transfer_id
      ? transferIdMap.get(transaction.transfer_id)
      : null;
    const newDebtId = transaction.debt_id
      ? debtIdMap.get(transaction.debt_id)
      : null;

    const { update, id } = resolveId(transaction.id, owners, userId);
    const fields = {
      account_id: newAccountId,
      category_id: newCategoryId ?? null,
      type: transaction.type,
      amount: transaction.amount,
      date: new Date(transaction.date),
      description: transaction.description ?? null,
      payee: transaction.payee ?? null,
      payment_method: transaction.payment_method ?? null,
      payment_status: transaction.payment_status ?? null,
      transfer_id: newTransferId ?? null,
      debt_id: newDebtId ?? null,
      is_draft: transaction.is_draft ?? false,
    };

    if (update) {
      await tx.transaction.update({
        where: { id },
        // Backups only carry live rows, so restore soft-deleted matches.
        data: { ...fields, deleted_at: null },
      });
      counters.transactions.updated++;
    } else {
      await tx.transaction.create({
        data: { id, user_id: userId, ...fields },
      });
      counters.transactions.created++;
    }
    transactionIdMap.set(transaction.id, id);
  }
}

/**
 * Step 9: Import Transaction-Label relations.
 * Junction rows carry a UNIQUE(transaction_id, label_id); duplicate pairs
 * inside the file would otherwise abort the whole chunk on insert.
 * The chunk passed in must already be de-duplicated by the route.
 */
export async function importTransactionLabelsChunk(
  tx: Tx,
  chunk: TransactionLabels,
  ctx: ImportContext
): Promise<void> {
  const { transactionIdMap, labelIdMap, counters } = ctx;

  const pending: { id: string; transaction_id: string; label_id: string }[] = [];

  for (const tl of chunk) {
    const newTransactionId = transactionIdMap.get(tl.transaction_id);
    const newLabelId = labelIdMap.get(tl.label_id);

    if (!newTransactionId || !newLabelId) {
      counters.transactionLabels.skipped++;
      continue;
    }
    pending.push({ id: tl.id, transaction_id: newTransactionId, label_id: newLabelId });
  }

  if (pending.length === 0) return;

  const [existingRows, takenRows] = await Promise.all([
    tx.transactionLabel.findMany({
      where: {
        transaction_id: { in: pending.map((p) => p.transaction_id) },
        label_id: { in: pending.map((p) => p.label_id) },
      },
      select: { transaction_id: true, label_id: true },
    }),
    tx.transactionLabel.findMany({
      where: { id: { in: pending.map((p) => p.id) } },
      select: { id: true },
    }),
  ]);
  const existingPairs = new Set(
    existingRows.map((r) => `${r.transaction_id}|${r.label_id}`)
  );
  const takenIds = new Set(takenRows.map((r) => r.id));

  const toCreate = pending.filter((p) => {
    if (existingPairs.has(`${p.transaction_id}|${p.label_id}`)) {
      counters.transactionLabels.updated++;
      return false;
    }
    return true;
  });

  if (toCreate.length > 0) {
    const result = await tx.transactionLabel.createMany({
      data: toCreate.map((p) => ({
        id: takenIds.has(p.id) ? createId() : p.id,
        transaction_id: p.transaction_id,
        label_id: p.label_id,
      })),
      skipDuplicates: true,
    });
    counters.transactionLabels.created += result.count;
  }
}

/**
 * Step 10: Import Debt-Label relations (absent from exportVersion 1.0.x files).
 * The chunk passed in must already be de-duplicated by the route.
 */
export async function importDebtLabelsChunk(
  tx: Tx,
  chunk: DebtLabels,
  ctx: ImportContext
): Promise<void> {
  const { debtIdMap, labelIdMap, counters } = ctx;

  const pending: { id: string; debt_id: string; label_id: string }[] = [];

  for (const dl of chunk) {
    const newDebtId = debtIdMap.get(dl.debt_id);
    const newLabelId = labelIdMap.get(dl.label_id);

    if (!newDebtId || !newLabelId) {
      counters.debtLabels.skipped++;
      continue;
    }
    pending.push({ id: dl.id, debt_id: newDebtId, label_id: newLabelId });
  }

  if (pending.length === 0) return;

  const [existingRows, takenRows] = await Promise.all([
    tx.debtLabel.findMany({
      where: {
        debt_id: { in: pending.map((p) => p.debt_id) },
        label_id: { in: pending.map((p) => p.label_id) },
      },
      select: { debt_id: true, label_id: true },
    }),
    tx.debtLabel.findMany({
      where: { id: { in: pending.map((p) => p.id) } },
      select: { id: true },
    }),
  ]);
  const existingPairs = new Set(existingRows.map((r) => `${r.debt_id}|${r.label_id}`));
  const takenIds = new Set(takenRows.map((r) => r.id));

  const toCreate = pending.filter((p) => {
    if (existingPairs.has(`${p.debt_id}|${p.label_id}`)) {
      counters.debtLabels.updated++;
      return false;
    }
    return true;
  });

  if (toCreate.length > 0) {
    const result = await tx.debtLabel.createMany({
      data: toCreate.map((p) => ({
        id: takenIds.has(p.id) ? createId() : p.id,
        debt_id: p.debt_id,
        label_id: p.label_id,
      })),
      skipDuplicates: true,
    });
    counters.debtLabels.created += result.count;
  }
}

/**
 * Step 11: Import Saved Filters (absent from exportVersion < 1.2.0 files).
 * SavedFilter has no hard FK to the entities it references — its `filters`
 * JSON stores their IDs denormalized — so references are remapped through
 * the category/account/label maps instead of being skipped when unresolved.
 */
export async function importSavedFiltersChunk(
  tx: Tx,
  chunk: SavedFilters,
  ctx: ImportContext
): Promise<void> {
  const { userId, accountIdMap, categoryIdMap, labelIdMap, counters, resolveId } = ctx;

  const rows = await tx.savedFilter.findMany({
    where: { id: { in: chunk.map((sf) => sf.id) } },
    select: { id: true, user_id: true },
  });
  const owners = new Map(rows.map((r) => [r.id, r.user_id] as const));

  // Rows are unique per (user, name, context), so look up existing
  // matches for the file's pairs before deciding create vs. update.
  const pairKeys = [
    ...new Set(chunk.map((sf) => `${sf.name}\u0000${sf.context}`)),
  ];
  const keyedRows = await tx.savedFilter.findMany({
    where: {
      user_id: userId,
      OR: pairKeys.map((pairKey) => {
        const separator = pairKey.indexOf('\u0000');
        return {
          name: pairKey.slice(0, separator),
          context: pairKey.slice(separator + 1) as SavedFilterContext,
        };
      }),
    },
    select: { id: true, name: true, context: true },
  });
  const keyed = new Map(
    keyedRows.map((r) => [`${r.name}\u0000${r.context}`, r.id])
  );

  for (const savedFilter of chunk) {
    const filters = remapSavedFilterReferences(savedFilter.filters, {
      categories: categoryIdMap,
      accounts: accountIdMap,
      labels: labelIdMap,
    });
    const data = {
      name: savedFilter.name,
      context: savedFilter.context,
      filters: filters as Prisma.InputJsonValue,
      sort_order: savedFilter.sort_order,
    };

    const pairKey = `${savedFilter.name}\u0000${savedFilter.context}`;
    const existingByKey = keyed.get(pairKey);

    // Prefer the unique (name, context) match: updating the row the
    // preset was renamed to avoids colliding with a locally created
    // filter that now holds that name.
    if (existingByKey) {
      await tx.savedFilter.update({ where: { id: existingByKey }, data });
      counters.savedFilters.updated++;
      continue;
    }

    const { update, id } = resolveId(savedFilter.id, owners, userId);
    if (update) {
      // Same row re-imported — restore its name/filters in place.
      await tx.savedFilter.update({ where: { id }, data });
      counters.savedFilters.updated++;
    } else {
      await tx.savedFilter.create({
        data: { id, user_id: userId, ...data },
      });
      counters.savedFilters.created++;
    }
  }
}
