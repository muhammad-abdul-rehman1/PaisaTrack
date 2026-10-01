export interface BudgetStatus {
  percent: number;
  status: 'normal' | 'warning' | 'exceeded';
  remainingPaisa: number;
}

export function getBudgetStatus(spentPaisa: number, budgetPaisa: number): BudgetStatus {
  if (budgetPaisa <= 0) {
    return {
      percent: 100,
      status: spentPaisa > 0 ? 'exceeded' : 'normal',
      remainingPaisa: 0,
    };
  }

  const rawPercent = (spentPaisa / budgetPaisa) * 100;
  const percent = Math.round(rawPercent * 10) / 10;
  const remainingPaisa = budgetPaisa - spentPaisa;

  let status: 'normal' | 'warning' | 'exceeded' = 'normal';
  if (percent >= 100) {
    status = 'exceeded';
  } else if (percent >= 80) {
    status = 'warning';
  }

  return {
    percent,
    status,
    remainingPaisa,
  };
}

export interface GoalProgress {
  percent: number;
  remainingPaisa: number;
  isOverdue: boolean;
  daysRemaining: number;
}

export function calculateGoalProgress(
  currentPaisa: number,
  targetPaisa: number,
  targetDateMs: number,
  nowMs = Date.now(),
): GoalProgress {
  if (targetPaisa <= 0) {
    return { percent: 100, remainingPaisa: 0, isOverdue: false, daysRemaining: 0 };
  }

  const percent = Math.min(100, Math.round((currentPaisa / targetPaisa) * 1000) / 10);
  const remainingPaisa = Math.max(0, targetPaisa - currentPaisa);
  const diffDays = Math.ceil((targetDateMs - nowMs) / (1000 * 60 * 60 * 24));
  const isOverdue = diffDays < 0 && percent < 100;

  return {
    percent,
    remainingPaisa,
    isOverdue,
    daysRemaining: Math.max(0, diffDays),
  };
}
