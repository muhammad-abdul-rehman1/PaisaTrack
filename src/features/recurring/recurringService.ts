import { expoDb } from '../../db/client';
import { RecurringRule } from '../../db/schema';
import { generateUUID, transactionService } from '../transactions/transactionService';
import { computeNextRunDate } from './recurringEngine';

export interface RecurringRuleWithDetails extends RecurringRule {
  accountName: string;
  categoryName: string;
  categoryColor: string;
}

export const recurringService = {
  getAll(): RecurringRuleWithDetails[] {
    const query = `
      SELECT 
        r.id,
        r.type,
        r.amount,
        r.account_id as accountId,
        r.to_account_id as toAccountId,
        r.category_id as categoryId,
        r.frequency,
        r.next_run_date as nextRunDate,
        r.last_run_date as lastRunDate,
        r.is_active as isActive,
        r.note,
        r.created_at as createdAt,
        a.name as accountName,
        c.name as categoryName,
        c.color as categoryColor
      FROM recurring_rules r
      JOIN accounts a ON r.account_id = a.id
      JOIN categories c ON r.category_id = c.id
      ORDER BY r.next_run_date ASC
    `;
    return expoDb.getAllSync<RecurringRuleWithDetails>(query);
  },

  create(params: {
    type: 'income' | 'expense' | 'transfer';
    amount: number;
    accountId: string;
    toAccountId?: string | null;
    categoryId: string;
    frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
    startDate: number;
    note?: string | null;
  }): string {
    const id = generateUUID();
    expoDb.runSync(
      `INSERT INTO recurring_rules (
        id, type, amount, account_id, to_account_id, category_id, frequency, next_run_date, last_run_date, is_active, note, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 1, ?, ?)`,
      [
        id,
        params.type,
        params.amount,
        params.accountId,
        params.toAccountId || null,
        params.categoryId,
        params.frequency,
        params.startDate,
        params.note || null,
        Date.now(),
      ],
    );
    return id;
  },

  toggleActive(id: string, active: boolean): void {
    expoDb.runSync('UPDATE recurring_rules SET is_active = ? WHERE id = ?', [active ? 1 : 0, id]);
  },

  delete(id: string): void {
    expoDb.runSync('DELETE FROM recurring_rules WHERE id = ?', [id]);
  },

  /**
   * Processes all active recurring rules that are due.
   * Creates corresponding transactions and advances the next_run_date.
   * Returns count of generated transactions.
   */
  processDueRules(): number {
    const now = Date.now();
    const dueRules = expoDb.getAllSync<RecurringRule>(
      `SELECT 
        id,
        type,
        amount,
        account_id as accountId,
        to_account_id as toAccountId,
        category_id as categoryId,
        frequency,
        next_run_date as nextRunDate,
        last_run_date as lastRunDate,
        is_active as isActive,
        note,
        created_at as createdAt
       FROM recurring_rules WHERE is_active = 1 AND next_run_date <= ?`,
      [now],
    );

    let generatedCount = 0;

    for (const rule of dueRules) {
      try {
        // Create the transaction
        transactionService.create({
          type: rule.type as 'income' | 'expense' | 'transfer',
          amount: rule.amount,
          accountId: rule.accountId,
          toAccountId: rule.toAccountId,
          categoryId: rule.categoryId,
          note: `Auto-generated recurring: ${rule.note || rule.type}`,
          date: rule.nextRunDate,
          recurringRuleId: rule.id,
          tags: ['recurring'],
        });

        // Advance to next run date
        const nextDate = computeNextRunDate(
          rule.nextRunDate,
          rule.frequency as 'daily' | 'weekly' | 'monthly' | 'yearly',
        );

        expoDb.runSync(
          'UPDATE recurring_rules SET next_run_date = ?, last_run_date = ? WHERE id = ?',
          [nextDate, rule.nextRunDate, rule.id],
        );

        generatedCount++;
      } catch (err) {
        console.error('Failed to process recurring rule:', rule.id, err);
      }
    }

    return generatedCount;
  },
};
