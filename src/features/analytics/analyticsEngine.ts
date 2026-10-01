export interface CategorySpendItem {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  totalPaisa: number;
  percentage: number;
}

export interface MonthSummary {
  month: string; // YYYY-MM
  incomePaisa: number;
  expensePaisa: number;
  netPaisa: number;
}

export interface KPIStats {
  totalIncomePaisa: number;
  totalExpensePaisa: number;
  savingsRate: number; // percentage 0 - 100
  averageDailySpendPaisa: number;
  biggestTransactionPaisa: number;
  momExpenseChangePercent: number; // Month-over-month % change
}

/**
 * Calculates savings rate: (Income - Expense) / Income * 100
 * If income is 0 or negative, returns 0.
 */
export function calculateSavingsRate(incomePaisa: number, expensePaisa: number): number {
  if (incomePaisa <= 0) return 0;
  const savings = incomePaisa - expensePaisa;
  if (savings <= 0) return 0;
  return Math.min(100, Math.round((savings / incomePaisa) * 1000) / 10);
}

/**
 * Calculates average daily spend over a period.
 */
export function calculateAverageDailySpend(expensePaisa: number, days: number): number {
  if (days <= 0 || expensePaisa <= 0) return 0;
  return Math.round(expensePaisa / days);
}

/**
 * Calculates Month-over-Month % change.
 * If previous is 0 and current > 0, returns 100%.
 */
export function calculateMoMChange(currentPaisa: number, previousPaisa: number): number {
  if (previousPaisa === 0) {
    return currentPaisa > 0 ? 100 : 0;
  }
  const diff = currentPaisa - previousPaisa;
  return Math.round((diff / previousPaisa) * 1000) / 10;
}

/**
 * Ranks category expenses and computes percentage share.
 */
export function rankCategoryExpenses(
  categoryTotals: {
    categoryId: string;
    categoryName: string;
    categoryColor: string;
    categoryIcon: string;
    totalPaisa: number;
  }[],
): CategorySpendItem[] {
  const total = categoryTotals.reduce((sum, item) => sum + item.totalPaisa, 0);

  return categoryTotals
    .filter(item => item.totalPaisa > 0)
    .sort((a, b) => b.totalPaisa - a.totalPaisa)
    .map(item => ({
      ...item,
      percentage: total > 0 ? Math.round((item.totalPaisa / total) * 1000) / 10 : 0,
    }));
}
