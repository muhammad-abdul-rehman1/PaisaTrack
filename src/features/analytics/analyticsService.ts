import { expoDb } from '../../db/client';
import {
  calculateSavingsRate,
  calculateAverageDailySpend,
  calculateMoMChange,
  rankCategoryExpenses,
  CategorySpendItem,
  MonthSummary,
  KPIStats,
} from './analyticsEngine';

export type TimeRange = '1W' | '1M' | '3M' | '1Y' | 'ALL';

export interface ChartDataPoint {
  value: number;
  label?: string;
  dataPointText?: string;
  dateStr?: string;
}

export interface BarGroupDataPoint {
  value: number;
  label?: string;
  spacing?: number;
  frontColor?: string;
  isSecondary?: boolean;
}

export interface DonutDataPoint {
  value: number;
  color: string;
  text?: string;
  legendText?: string;
  name?: string;
}

export const analyticsService = {
  getStartDate(range: TimeRange): number {
    const now = new Date();
    if (range === '1W') {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      return d.getTime();
    }
    if (range === '1M') {
      const d = new Date(now);
      d.setMonth(d.getMonth() - 1);
      return d.getTime();
    }
    if (range === '3M') {
      const d = new Date(now);
      d.setMonth(d.getMonth() - 3);
      return d.getTime();
    }
    if (range === '1Y') {
      const d = new Date(now);
      d.setFullYear(d.getFullYear() - 1);
      return d.getTime();
    }
    return 0; // ALL
  },

  /**
   * Retrieves Net Worth over time data points for gifted-charts line chart.
   */
  getNetWorthOverTime(range: TimeRange, accountId?: string): ChartDataPoint[] {
    const startMs = this.getStartDate(range);
    const now = Date.now();

    // Get current balance as end point
    let currentBalanceQuery =
      'SELECT COALESCE(SUM(current_balance), 0) as balance FROM accounts WHERE is_archived = 0';
    const cbParams: (string | number)[] = [];
    if (accountId) {
      currentBalanceQuery =
        'SELECT COALESCE(SUM(current_balance), 0) as balance FROM accounts WHERE id = ?';
      cbParams.push(accountId);
    }
    const endBalanceRes = expoDb.getAllSync<{ balance: number }>(currentBalanceQuery, cbParams);
    const endBalance = endBalanceRes[0]?.balance || 0;

    // Get all transactions in reverse chronological order
    let txQuery = `
      SELECT id, type, amount, fee, account_id, to_account_id, date
      FROM transactions
      WHERE 1=1
    `;
    const txParams: (string | number)[] = [];
    if (accountId) {
      txQuery += ` AND (account_id = ? OR to_account_id = ?)`;
      txParams.push(accountId, accountId);
    }
    txQuery += ` ORDER BY date DESC`;

    const txns = expoDb.getAllSync<{
      id: string;
      type: 'income' | 'expense' | 'transfer';
      amount: number;
      fee: number;
      account_id: string;
      to_account_id: string | null;
      date: number;
    }>(txQuery, txParams);

    // Build timeline points (7 to 12 sample points across the period)
    const pointsCount = range === '1W' ? 7 : range === '1M' ? 10 : 12;
    const intervalMs =
      (now - Math.max(startMs, now - (range === 'ALL' ? 365 * 24 * 3600 * 1000 : now - startMs))) /
      pointsCount;

    const timestamps: number[] = [];
    for (let i = 0; i <= pointsCount; i++) {
      timestamps.push(Math.round(now - (pointsCount - i) * intervalMs));
    }

    const result: ChartDataPoint[] = [];

    // For each point, calculate historical balance
    for (const ts of timestamps) {
      // Delta between end balance and balance at timestamp ts
      let delta = 0;
      for (const t of txns) {
        if (t.date > ts) {
          // Transaction happened after ts, unwind its effect
          if (accountId) {
            if (t.account_id === accountId) {
              if (t.type === 'income') delta -= t.amount;
              else if (t.type === 'expense') delta += t.amount;
              else if (t.type === 'transfer') delta += t.amount + (t.fee || 0);
            } else if (t.to_account_id === accountId && t.type === 'transfer') {
              delta -= t.amount;
            }
          } else {
            // Whole portfolio
            if (t.type === 'income') delta -= t.amount;
            else if (t.type === 'expense') delta += t.amount;
            // Transfers between own accounts have net zero effect (except fees)
            else if (t.type === 'transfer' && t.fee > 0) delta += t.fee;
          }
        }
      }

      const historicalBalance = Math.max(0, endBalance + delta);
      const d = new Date(ts);
      const label =
        range === '1W'
          ? d.toLocaleDateString('en-US', { weekday: 'narrow' })
          : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      result.push({
        value: Math.round(historicalBalance / 100), // In PKR for chart rendering
        label,
        dateStr: d.toLocaleDateString('en-PK'),
      });
    }

    return result;
  },

  /**
   * Retrieves Balance distribution across accounts for donut chart.
   */
  getBalanceDistribution(): DonutDataPoint[] {
    const accounts = expoDb.getAllSync<{
      id: string;
      name: string;
      current_balance: number;
      color: string;
    }>(
      'SELECT id, name, current_balance, color FROM accounts WHERE is_archived = 0 AND current_balance > 0 ORDER BY current_balance DESC',
    );

    const total = accounts.reduce((sum, a) => sum + a.current_balance, 0);
    if (total === 0) return [];

    return accounts.map(a => {
      const pkr = Math.round(a.current_balance / 100);
      const pct = Math.round((a.current_balance / total) * 100);
      return {
        value: pkr,
        color: a.color,
        text: `${pct}%`,
        legendText: a.name,
        name: a.name,
      };
    });
  },

  /**
   * Retrieves monthly income vs expense for grouped bar chart (last 6 months).
   */
  getMonthlyIncomeVsExpense(accountId?: string): {
    barData: BarGroupDataPoint[];
    summaries: MonthSummary[];
  } {
    const summaries: MonthSummary[] = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const monthStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const startMs = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
      const endMs = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999).getTime();

      let inQuery = `SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE type = 'income' AND date >= ? AND date <= ?`;
      let exQuery = `SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE type = 'expense' AND date >= ? AND date <= ?`;
      const inParams: (string | number)[] = [startMs, endMs];
      const exParams: (string | number)[] = [startMs, endMs];

      if (accountId) {
        inQuery += ` AND account_id = ?`;
        exQuery += ` AND account_id = ?`;
        inParams.push(accountId);
        exParams.push(accountId);
      }

      const incomeRes = expoDb.getAllSync<{ total: number }>(inQuery, inParams);
      const expenseRes = expoDb.getAllSync<{ total: number }>(exQuery, exParams);

      const incomePaisa = incomeRes[0]?.total || 0;
      const expensePaisa = expenseRes[0]?.total || 0;

      summaries.push({
        month: monthStr,
        incomePaisa,
        expensePaisa,
        netPaisa: incomePaisa - expensePaisa,
      });
    }

    const barData: BarGroupDataPoint[] = [];
    summaries.forEach(s => {
      const monthLabel = new Date(`${s.month}-01`).toLocaleDateString('en-US', { month: 'short' });
      // Income bar (green)
      barData.push({
        value: Math.round(s.incomePaisa / 100),
        label: monthLabel,
        spacing: 4,
        frontColor: '#10B981',
      });
      // Expense bar (red)
      barData.push({
        value: Math.round(s.expensePaisa / 100),
        frontColor: '#EF4444',
        isSecondary: true,
      });
    });

    return { barData, summaries };
  },

  /**
   * Retrieves category spend ranked and formatted for donut + ranked list.
   */
  getCategorySpend(
    range: TimeRange,
    accountId?: string,
  ): { ranked: CategorySpendItem[]; totalPaisa: number; donutData: DonutDataPoint[] } {
    const startMs = this.getStartDate(range);

    let query = `
      SELECT 
        c.id as categoryId,
        c.name as categoryName,
        c.color as categoryColor,
        c.icon as categoryIcon,
        COALESCE(SUM(t.amount), 0) as totalPaisa
      FROM categories c
      JOIN transactions t ON t.category_id = c.id
      WHERE t.type = 'expense' AND t.date >= ?
    `;
    const params: (string | number)[] = [startMs];

    if (accountId) {
      query += ` AND t.account_id = ?`;
      params.push(accountId);
    }

    query += ` GROUP BY c.id, c.name, c.color, c.icon`;

    const raw = expoDb.getAllSync<{
      categoryId: string;
      categoryName: string;
      categoryColor: string;
      categoryIcon: string;
      totalPaisa: number;
    }>(query, params);

    const ranked = rankCategoryExpenses(raw);
    const totalPaisa = ranked.reduce((acc, c) => acc + c.totalPaisa, 0);

    const donutData: DonutDataPoint[] = ranked.map(c => ({
      value: Math.round(c.totalPaisa / 100),
      color: c.categoryColor,
      text: `${c.percentage}%`,
      legendText: c.categoryName,
      name: c.categoryName,
    }));

    return { ranked, totalPaisa, donutData };
  },

  /**
   * Retrieves top KPI statistics for dashboard & analytics cards.
   */
  getKPIStats(range: TimeRange, accountId?: string): KPIStats {
    const startMs = this.getStartDate(range);
    const now = Date.now();
    const days = Math.max(
      1,
      Math.round((now - (startMs || now - 30 * 24 * 3600 * 1000)) / (24 * 3600 * 1000)),
    );

    let baseQuery = `WHERE date >= ?`;
    const baseParams: (string | number)[] = [startMs];
    if (accountId) {
      baseQuery += ` AND account_id = ?`;
      baseParams.push(accountId);
    }

    // Total income
    const incRes = expoDb.getAllSync<{ total: number }>(
      `SELECT COALESCE(SUM(amount), 0) as total FROM transactions ${baseQuery} AND type = 'income'`,
      baseParams,
    );
    const totalIncomePaisa = incRes[0]?.total || 0;

    // Total expense
    const expRes = expoDb.getAllSync<{ total: number }>(
      `SELECT COALESCE(SUM(amount), 0) as total FROM transactions ${baseQuery} AND type = 'expense'`,
      baseParams,
    );
    const totalExpensePaisa = expRes[0]?.total || 0;

    // Biggest transaction
    const maxRes = expoDb.getAllSync<{ maxVal: number }>(
      `SELECT COALESCE(MAX(amount), 0) as maxVal FROM transactions ${baseQuery}`,
      baseParams,
    );
    const biggestTransactionPaisa = maxRes[0]?.maxVal || 0;

    // Month over Month calculation
    const nowDate = new Date();
    const curMonthStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1).getTime();
    const prevMonthStart = new Date(nowDate.getFullYear(), nowDate.getMonth() - 1, 1).getTime();
    const prevMonthEnd = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      0,
      23,
      59,
      59,
      999,
    ).getTime();

    let curMonthExpQuery = `SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE type = 'expense' AND date >= ?`;
    let prevMonthExpQuery = `SELECT COALESCE(SUM(amount), 0) as total FROM transactions WHERE type = 'expense' AND date >= ? AND date <= ?`;
    const curParams: (string | number)[] = [curMonthStart];
    const prevParams: (string | number)[] = [prevMonthStart, prevMonthEnd];

    if (accountId) {
      curMonthExpQuery += ` AND account_id = ?`;
      prevMonthExpQuery += ` AND account_id = ?`;
      curParams.push(accountId);
      prevParams.push(accountId);
    }

    const curExp = expoDb.getAllSync<{ total: number }>(curMonthExpQuery, curParams)[0]?.total || 0;
    const prevExp =
      expoDb.getAllSync<{ total: number }>(prevMonthExpQuery, prevParams)[0]?.total || 0;

    const momExpenseChangePercent = calculateMoMChange(curExp, prevExp);
    const savingsRate = calculateSavingsRate(totalIncomePaisa, totalExpensePaisa);
    const averageDailySpendPaisa = calculateAverageDailySpend(totalExpensePaisa, days);

    return {
      totalIncomePaisa,
      totalExpensePaisa,
      savingsRate,
      averageDailySpendPaisa,
      biggestTransactionPaisa,
      momExpenseChangePercent,
    };
  },
};
