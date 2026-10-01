export interface BalanceTxn {
  id?: string;
  type: 'income' | 'expense' | 'transfer';
  amount: number; // in paisas
  accountId: string;
  toAccountId?: string | null;
  fee?: number; // in paisas
}

/**
 * Pure calculation to compute account balance from opening balance and full transaction history.
 * Guarantees zero discrepancy with transactions.
 */
export function calculateAccountBalance(
  openingBalance: number,
  transactions: BalanceTxn[],
  targetAccountId: string,
): number {
  let balance = openingBalance;

  for (const txn of transactions) {
    if (txn.accountId === targetAccountId) {
      if (txn.type === 'income') {
        balance += txn.amount;
      } else if (txn.type === 'expense') {
        balance -= txn.amount;
      } else if (txn.type === 'transfer') {
        // Debited from source account
        balance -= txn.amount;
        if (txn.fee && txn.fee > 0) {
          balance -= txn.fee;
        }
      }
    } else if (txn.toAccountId === targetAccountId && txn.type === 'transfer') {
      // Credited to destination account
      balance += txn.amount;
    }
  }

  return balance;
}

/**
 * Computes net worth across an array of accounts.
 */
export function calculateNetWorth(
  accounts: { currentBalance: number; isArchived?: number }[],
): number {
  return accounts.filter(acc => !acc.isArchived).reduce((sum, acc) => sum + acc.currentBalance, 0);
}

/**
 * Aggregates budget spending for a category given transactions in a specific month.
 */
export function calculateCategorySpend(
  transactions: { type: string; categoryId: string; amount: number; date: number }[],
  categoryId: string,
  startOfMonthMs: number,
  endOfMonthMs: number,
): number {
  return transactions
    .filter(
      txn =>
        txn.type === 'expense' &&
        txn.categoryId === categoryId &&
        txn.date >= startOfMonthMs &&
        txn.date <= endOfMonthMs,
    )
    .reduce((sum, txn) => sum + txn.amount, 0);
}
