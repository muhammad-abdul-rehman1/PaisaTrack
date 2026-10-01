import { expoDb } from '../../db/client';
import { generateUUID } from '../transactions/transactionService';
import { getBudgetStatus, BudgetStatus } from './budgetEngine';

export interface BudgetWithProgress {
  id: string;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  amount: number; // in paisas
  spentPaisa: number;
  month: string;
  progress: BudgetStatus;
}

export const budgetService = {
  getCurrentMonth(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  },

  getBudgetsForMonth(month: string): BudgetWithProgress[] {
    const [yearStr, monthNumStr] = month.split('-');
    const year = parseInt(yearStr, 10);
    const monthIndex = parseInt(monthNumStr, 10) - 1;

    const startMs = new Date(year, monthIndex, 1).getTime();
    const endMs = new Date(year, monthIndex + 1, 0, 23, 59, 59, 999).getTime();

    const query = `
      SELECT 
        b.id,
        b.category_id as categoryId,
        b.amount,
        b.month,
        c.name as categoryName,
        c.color as categoryColor,
        c.icon as categoryIcon,
        COALESCE((
          SELECT SUM(t.amount) 
          FROM transactions t 
          WHERE t.category_id = b.category_id 
            AND t.type = 'expense' 
            AND t.date >= ? 
            AND t.date <= ?
        ), 0) as spentPaisa
      FROM budgets b
      JOIN categories c ON b.category_id = c.id
      WHERE b.month = ?
      ORDER BY b.amount DESC
    `;

    const raw = expoDb.getAllSync<{
      id: string;
      categoryId: string;
      categoryName: string;
      categoryColor: string;
      categoryIcon: string;
      amount: number;
      month: string;
      spentPaisa: number;
    }>(query, [startMs, endMs, month]);

    return raw.map(b => ({
      ...b,
      progress: getBudgetStatus(b.spentPaisa, b.amount),
    }));
  },

  upsert(categoryId: string, amount: number, month: string): string {
    const existing = expoDb.getAllSync<{ id: string }>(
      'SELECT id FROM budgets WHERE category_id = ? AND month = ?',
      [categoryId, month],
    );

    if (existing.length > 0) {
      expoDb.runSync('UPDATE budgets SET amount = ? WHERE id = ?', [amount, existing[0].id]);
      return existing[0].id;
    }

    const id = generateUUID();
    expoDb.runSync('INSERT INTO budgets (id, category_id, amount, month) VALUES (?, ?, ?, ?)', [
      id,
      categoryId,
      amount,
      month,
    ]);
    return id;
  },

  delete(id: string): void {
    expoDb.runSync('DELETE FROM budgets WHERE id = ?', [id]);
  },
};
