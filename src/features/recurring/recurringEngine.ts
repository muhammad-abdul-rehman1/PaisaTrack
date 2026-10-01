export function computeNextRunDate(
  currentDateMs: number,
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly',
): number {
  const d = new Date(currentDateMs);

  switch (frequency) {
    case 'daily':
      d.setDate(d.getDate() + 1);
      break;
    case 'weekly':
      d.setDate(d.getDate() + 7);
      break;
    case 'monthly':
      d.setMonth(d.getMonth() + 1);
      break;
    case 'yearly':
      d.setFullYear(d.getFullYear() + 1);
      break;
  }

  return d.getTime();
}
