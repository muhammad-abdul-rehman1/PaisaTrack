import { expoDb } from '../../db/client';
import { Transaction } from '../../db/schema';

// Simple UUID generator for browser / react-native offline usage
export function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface TransactionFilters {
  accountId?: string;
  categoryId?: string;
  type?: string;
  limit?: number;
  offset?: number;
  search?: string;
}

function buildFilterClause(filter?: TransactionFilters): {
  where: string;
  params: (string | number)[];
} {
  let where = '';
  const params: (string | number)[] = [];

  if (filter?.accountId) {
    where += ` AND (t.account_id = ? OR t.to_account_id = ?)`;
    params.push(filter.accountId, filter.accountId);
  }

  if (filter?.categoryId) {
    where += ` AND t.category_id = ?`;
    params.push(filter.categoryId);
  }

  if (filter?.type) {
    where += ` AND t.type = ?`;
    params.push(filter.type);
  }

  if (filter?.search && filter.search.trim()) {
    where += ` AND (t.note LIKE ? OR c.name LIKE ? OR a.name LIKE ?)`;
    const term = `%${filter.search.trim()}%`;
    params.push(term, term, term);
  }

  return { where, params };
}

export interface CreateTransactionParams {
  type: 'income' | 'expense' | 'transfer';
  amount: number; // in paisas
  accountId: string;
  toAccountId?: string | null;
  categoryId: string;
  fee?: number; // in paisas
  note?: string | null;
  date: number; // unix ms
  tags?: string[];
  recurringRuleId?: string | null;
}

export const transactionService = {
  getAll(filter?: TransactionFilters): (Transaction & {
    accountName: string;
    toAccountName?: string;
    categoryName: string;
    categoryColor: string;
    categoryIcon: string;
  })[] {
    let query = `
      SELECT 
        t.id,
        t.type,
        t.amount,
        t.account_id as accountId,
        t.to_account_id as toAccountId,
        t.category_id as categoryId,
        t.fee,
        t.note,
        t.date,
        t.tags,
        t.recurring_rule_id as recurringRuleId,
        t.transfer_parent_id as transferParentId,
        t.created_at as createdAt,
        a.name as accountName,
        ta.name as toAccountName,
        c.name as categoryName,
        c.color as categoryColor,
        c.icon as categoryIcon
      FROM transactions t
      JOIN accounts a ON t.account_id = a.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      JOIN categories c ON t.category_id = c.id
      WHERE 1=1
    `;
    const { where, params } = buildFilterClause(filter);
    query += where;
    query += ` ORDER BY t.date DESC, t.created_at DESC`;

    if (filter?.limit) {
      query += ` LIMIT ?`;
      params.push(filter.limit);

      if (filter?.offset) {
        query += ` OFFSET ?`;
        params.push(filter.offset);
      }
    }

    return expoDb.getAllSync(query, params) as (Transaction & {
      accountName: string;
      toAccountName?: string;
      categoryName: string;
      categoryColor: string;
      categoryIcon: string;
    })[];
  },

  count(filter?: TransactionFilters): number {
    const { where, params } = buildFilterClause(filter);
    const query = `
      SELECT COUNT(*) as total
      FROM transactions t
      JOIN accounts a ON t.account_id = a.id
      JOIN categories c ON t.category_id = c.id
      WHERE 1=1
      ${where}
    `;
    const result = expoDb.getAllSync<{ total: number }>(query, params);
    return result[0]?.total ?? 0;
  },

  getById(
    id: string,
  ):
    | (Transaction & {
        accountName: string;
        toAccountName?: string;
        categoryName: string;
        categoryColor: string;
        categoryIcon: string;
      })
    | null {
    const query = `
      SELECT 
        t.id,
        t.type,
        t.amount,
        t.account_id as accountId,
        t.to_account_id as toAccountId,
        t.category_id as categoryId,
        t.fee,
        t.note,
        t.date,
        t.tags,
        t.recurring_rule_id as recurringRuleId,
        t.transfer_parent_id as transferParentId,
        t.created_at as createdAt,
        a.name as accountName,
        ta.name as toAccountName,
        c.name as categoryName,
        c.color as categoryColor,
        c.icon as categoryIcon
      FROM transactions t
      JOIN accounts a ON t.account_id = a.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      JOIN categories c ON t.category_id = c.id
      WHERE t.id = ?
    `;
    const result = expoDb.getAllSync(query, [id]);
    return (
      (result[0] as Transaction & {
        accountName: string;
        toAccountName?: string;
        categoryName: string;
        categoryColor: string;
        categoryIcon: string;
      }) || null
    );
  },

  create(params: CreateTransactionParams): string {
    const id = generateUUID();
    const createdAt = Date.now();
    const tagsJson = JSON.stringify(params.tags || []);
    const fee = params.fee || 0;

    expoDb.withTransactionSync(() => {
      // 1. Insert transaction
      expoDb.runSync(
        `INSERT INTO transactions (
          id, type, amount, account_id, to_account_id, category_id, fee, note, date, tags, recurring_rule_id, transfer_parent_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
        [
          id,
          params.type,
          params.amount,
          params.accountId,
          params.toAccountId || null,
          params.categoryId,
          fee,
          params.note || null,
          params.date,
          tagsJson,
          params.recurringRuleId || null,
          createdAt,
        ],
      );

      // 2. Adjust account balances atomically
      if (params.type === 'income') {
        expoDb.runSync(
          `UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ?`,
          [params.amount, createdAt, params.accountId],
        );
      } else if (params.type === 'expense') {
        expoDb.runSync(
          `UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ?`,
          [params.amount, createdAt, params.accountId],
        );
      } else if (params.type === 'transfer') {
        if (!params.toAccountId) {
          throw new Error('Destination account required for transfer');
        }
        // Debit source account
        expoDb.runSync(
          `UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ?`,
          [params.amount, createdAt, params.accountId],
        );
        // Credit destination account
        expoDb.runSync(
          `UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ?`,
          [params.amount, createdAt, params.toAccountId],
        );

        // If transfer has a fee, record it as a separate expense transaction and debit source
        if (fee > 0) {
          const feeTxnId = generateUUID();
          expoDb.runSync(
            `INSERT INTO transactions (
              id, type, amount, account_id, to_account_id, category_id, fee, note, date, tags, recurring_rule_id, transfer_parent_id, created_at
            ) VALUES (?, 'expense', ?, ?, NULL, 'cat-fees', 0, ?, ?, '["transfer-fee"]', NULL, ?, ?)`,
            [
              feeTxnId,
              fee,
              params.accountId,
              `Fee for transfer to ${params.toAccountId}`,
              params.date,
              id,
              createdAt + 1,
            ],
          );

          expoDb.runSync(
            `UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ?`,
            [fee, createdAt, params.accountId],
          );
        }
      }
    });

    return id;
  },

  delete(id: string): void {
    const existing = expoDb.getAllSync<Transaction>('SELECT * FROM transactions WHERE id = ?', [
      id,
    ])[0];

    if (!existing) return;

    expoDb.withTransactionSync(() => {
      const now = Date.now();

      // If this transaction has associated fee transactions, revert and delete them
      const childFees = expoDb.getAllSync<any>(
        'SELECT * FROM transactions WHERE transfer_parent_id = ?',
        [id],
      );

      for (const childFee of childFees) {
        const feeAccId = childFee.accountId || childFee.account_id;
        expoDb.runSync(
          'UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ?',
          [childFee.amount, now, feeAccId],
        );
        expoDb.runSync('DELETE FROM transactions WHERE id = ?', [childFee.id]);
      }

      const accId = existing.accountId || (existing as any).account_id;
      const toAccId = existing.toAccountId || (existing as any).to_account_id;

      // Revert account balances
      if (existing.type === 'income') {
        expoDb.runSync(
          'UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ?',
          [existing.amount, now, accId],
        );
      } else if (existing.type === 'expense') {
        expoDb.runSync(
          'UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ?',
          [existing.amount, now, accId],
        );
      } else if (existing.type === 'transfer') {
        // Revert source
        expoDb.runSync(
          'UPDATE accounts SET current_balance = current_balance + ?, updated_at = ? WHERE id = ?',
          [existing.amount, now, accId],
        );
        // Revert destination
        if (toAccId) {
          expoDb.runSync(
            'UPDATE accounts SET current_balance = current_balance - ?, updated_at = ? WHERE id = ?',
            [existing.amount, now, toAccId],
          );
        }
      }

      // Delete the transaction itself
      expoDb.runSync('DELETE FROM transactions WHERE id = ?', [id]);
    });
  },

  /**
   * Recalculates all account balances from scratch to ensure complete data integrity.
   */
  recalculateAllBalances(): void {
    expoDb.withTransactionSync(() => {
      const accountsList = expoDb.getAllSync<{ id: string; opening_balance: number }>(
        'SELECT id, opening_balance FROM accounts',
      );

      for (const acc of accountsList) {
        // Incomes directly to account
        const incomeRes = expoDb.getAllSync<{ total: number }>(
          `SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE account_id = ? AND type = 'income'`,
          [acc.id],
        );
        // Expenses directly from account
        const expenseRes = expoDb.getAllSync<{ total: number }>(
          `SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE account_id = ? AND type = 'expense'`,
          [acc.id],
        );
        // Transfers where this account is source (debited)
        const transferOutRes = expoDb.getAllSync<{ total: number }>(
          `SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE account_id = ? AND type = 'transfer'`,
          [acc.id],
        );
        // Transfers where this account is destination (credited)
        const transferInRes = expoDb.getAllSync<{ total: number }>(
          `SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE to_account_id = ? AND type = 'transfer'`,
          [acc.id],
        );

        const totalIncome = incomeRes[0]?.total || 0;
        const totalExpense = expenseRes[0]?.total || 0;
        const totalTransferOut = transferOutRes[0]?.total || 0;
        const totalTransferIn = transferInRes[0]?.total || 0;

        const computed =
          acc.opening_balance + totalIncome - totalExpense - totalTransferOut + totalTransferIn;

        expoDb.runSync('UPDATE accounts SET current_balance = ?, updated_at = ? WHERE id = ?', [
          computed,
          Date.now(),
          acc.id,
        ]);
      }
    });
  },
};
