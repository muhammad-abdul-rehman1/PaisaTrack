import { expoDb } from '../../db/client';
import { Goal } from '../../db/schema';
import { generateUUID } from '../transactions/transactionService';
import { calculateGoalProgress, GoalProgress } from '../budgets/budgetEngine';

export interface GoalWithProgress extends Goal {
  progress: GoalProgress;
}

export const goalService = {
  getAll(): GoalWithProgress[] {
    const raw = expoDb.getAllSync<Goal>(
      'SELECT * FROM goals ORDER BY is_completed ASC, target_date ASC',
    );
    return raw.map(g => ({
      ...g,
      progress: calculateGoalProgress(g.currentAmount, g.targetAmount, g.targetDate),
    }));
  },

  getById(id: string): GoalWithProgress | null {
    const raw = expoDb.getAllSync<Goal>('SELECT * FROM goals WHERE id = ?', [id]);
    if (!raw[0]) return null;
    return {
      ...raw[0],
      progress: calculateGoalProgress(raw[0].currentAmount, raw[0].targetAmount, raw[0].targetDate),
    };
  },

  create(
    name: string,
    targetAmount: number,
    initialAmount: number,
    targetDate: number,
    color: string,
    icon: string,
  ): string {
    const id = generateUUID();
    const isCompleted = initialAmount >= targetAmount ? 1 : 0;
    expoDb.runSync(
      `INSERT INTO goals (id, name, target_amount, current_amount, target_date, color, icon, is_completed, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, name, targetAmount, initialAmount, targetDate, color, icon, isCompleted, Date.now()],
    );
    return id;
  },

  update(
    id: string,
    name: string,
    targetAmount: number,
    targetDate: number,
    color: string,
    icon: string,
  ): void {
    const current = this.getById(id);
    if (!current) return;
    const isCompleted = current.currentAmount >= targetAmount ? 1 : 0;
    expoDb.runSync(
      `UPDATE goals SET name = ?, target_amount = ?, target_date = ?, color = ?, icon = ?, is_completed = ? WHERE id = ?`,
      [name, targetAmount, targetDate, color, icon, isCompleted, id],
    );
  },

  addFunds(id: string, deltaPaisa: number): void {
    const current = this.getById(id);
    if (!current) return;
    const newAmount = Math.max(0, current.currentAmount + deltaPaisa);
    const isCompleted = newAmount >= current.targetAmount ? 1 : 0;
    expoDb.runSync('UPDATE goals SET current_amount = ?, is_completed = ? WHERE id = ?', [
      newAmount,
      isCompleted,
      id,
    ]);
  },

  delete(id: string): void {
    expoDb.runSync('DELETE FROM goals WHERE id = ?', [id]);
  },
};
