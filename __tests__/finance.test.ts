import { describe, test, expect } from '@jest/globals';
import { pkrToPaisa, paisaToPkr, formatPaisa, sumPaisa } from '../src/lib/money';
import {
  calculateAccountBalance,
  calculateNetWorth,
  calculateCategorySpend,
  BalanceTxn,
} from '../src/features/transactions/balanceEngine';
import { getBudgetStatus, calculateGoalProgress } from '../src/features/budgets/budgetEngine';
import {
  calculateSavingsRate,
  calculateAverageDailySpend,
  calculateMoMChange,
  rankCategoryExpenses,
} from '../src/features/analytics/analyticsEngine';
import { computeNextRunDate } from '../src/features/recurring/recurringEngine';

describe('PaisaTrack Core Financial Engine', () => {
  describe('Money Utilities (Paisa precision)', () => {
    test('converts PKR to paisa integer correctly', () => {
      expect(pkrToPaisa(100)).toBe(10000);
      expect(pkrToPaisa('1250.50')).toBe(125050);
      expect(pkrToPaisa('Rs 15,000')).toBe(1500000);
      expect(pkrToPaisa(0)).toBe(0);
    });

    test('converts paisa to PKR accurately', () => {
      expect(paisaToPkr(10000)).toBe(100);
      expect(paisaToPkr(125050)).toBe(1250.5);
    });

    test('formats paisa to localized Pakistani Rupee string', () => {
      expect(formatPaisa(1250000, { symbol: 'Rs' })).toBe('Rs 12,500');
      expect(formatPaisa(1250050, { symbol: 'PKR' })).toBe('PKR 12,500.50');
      expect(formatPaisa(-50000, { symbol: 'Rs' })).toBe('-Rs 500');
      expect(formatPaisa(100000, { hideAmount: true })).toBe('Rs ••••••');
    });

    test('safely sums paisas', () => {
      expect(sumPaisa([10000, 25000, 5000])).toBe(40000);
    });
  });

  describe('Balance Engine & Atomic Dual-Leg Transfers', () => {
    const acc1 = 'meezan-1';
    const acc2 = 'sadapay-2';

    test('calculates balance with income and expense', () => {
      const openingBalance = 5000000; // 50,000 PKR
      const txns: BalanceTxn[] = [
        { type: 'income', amount: 2000000, accountId: acc1 }, // +20,000 PKR
        { type: 'expense', amount: 500000, accountId: acc1 }, // -5,000 PKR
      ];

      const balance = calculateAccountBalance(openingBalance, txns, acc1);
      expect(balance).toBe(6500000); // 65,000 PKR
    });

    test('calculates atomic dual-leg transfer between two accounts with fee', () => {
      const opening1 = 10000000; // 100,000 PKR
      const opening2 = 2000000;  // 20,000 PKR
      const transferAmount = 3000000; // 30,000 PKR
      const fee = 5000; // 50 PKR

      const txns: BalanceTxn[] = [
        {
          type: 'transfer',
          amount: transferAmount,
          accountId: acc1,
          toAccountId: acc2,
          fee: fee,
        },
      ];

      // Source account must be debited by amount + fee
      const balance1 = calculateAccountBalance(opening1, txns, acc1);
      expect(balance1).toBe(10000000 - 3000000 - 5000); // 69,950 PKR

      // Destination account must be credited by transfer amount
      const balance2 = calculateAccountBalance(opening2, txns, acc2);
      expect(balance2).toBe(2000000 + 3000000); // 50,000 PKR
    });

    test('calculates total net worth excluding archived accounts', () => {
      const accounts = [
        { currentBalance: 15000000, isArchived: 0 },
        { currentBalance: 5000000, isArchived: 0 },
        { currentBalance: 2000000, isArchived: 1 }, // archived
      ];
      expect(calculateNetWorth(accounts)).toBe(20000000);
    });

    test('calculates category spend in date range', () => {
      const now = Date.now();
      const txns = [
        { type: 'expense', categoryId: 'cat-food', amount: 150000, date: now - 1000 },
        { type: 'expense', categoryId: 'cat-food', amount: 250000, date: now - 2000 },
        { type: 'expense', categoryId: 'cat-fuel', amount: 500000, date: now - 1000 },
        { type: 'income', categoryId: 'cat-food', amount: 100000, date: now - 1000 },
      ];

      const foodSpend = calculateCategorySpend(txns, 'cat-food', now - 5000, now);
      expect(foodSpend).toBe(400000); // 1,500 + 2,500 = 4,000 PKR
    });
  });

  describe('Budget Warnings (80% and 100%)', () => {
    test('returns normal status when spending is under 80%', () => {
      const res = getBudgetStatus(1500000, 3000000); // 50%
      expect(res.status).toBe('normal');
      expect(res.percent).toBe(50);
      expect(res.remainingPaisa).toBe(1500000);
    });

    test('returns warning status when spending reaches 80% to 99%', () => {
      const res = getBudgetStatus(2500000, 3000000); // 83.3%
      expect(res.status).toBe('warning');
      expect(res.percent).toBe(83.3);
      expect(res.remainingPaisa).toBe(500000);
    });

    test('returns exceeded status when spending reaches or exceeds 100%', () => {
      const res = getBudgetStatus(3500000, 3000000); // 116.7%
      expect(res.status).toBe('exceeded');
      expect(res.percent).toBe(116.7);
      expect(res.remainingPaisa).toBe(-500000);
    });
  });

  describe('Savings Goals Progress', () => {
    test('calculates goal percentage and days remaining', () => {
      const now = Date.now();
      const targetDate = now + 10 * 24 * 3600 * 1000; // 10 days away
      const res = calculateGoalProgress(2500000, 10000000, targetDate, now); // 25%

      expect(res.percent).toBe(25);
      expect(res.remainingPaisa).toBe(7500000);
      expect(res.isOverdue).toBe(false);
      expect(res.daysRemaining).toBe(10);
    });

    test('flags overdue goals when past target date without reaching 100%', () => {
      const now = Date.now();
      const pastDate = now - 2 * 24 * 3600 * 1000;
      const res = calculateGoalProgress(5000000, 10000000, pastDate, now);

      expect(res.isOverdue).toBe(true);
    });
  });

  describe('Analytics Aggregations', () => {
    test('calculates savings rate correctly', () => {
      expect(calculateSavingsRate(10000000, 6000000)).toBe(40); // 40%
      expect(calculateSavingsRate(10000000, 12000000)).toBe(0); // expenses exceed income
      expect(calculateSavingsRate(0, 1000)).toBe(0);
    });

    test('calculates average daily spend', () => {
      expect(calculateAverageDailySpend(3000000, 30)).toBe(100000); // 1,000 PKR/day
    });

    test('calculates month over month % change', () => {
      expect(calculateMoMChange(3000000, 2000000)).toBe(50); // +50%
      expect(calculateMoMChange(1500000, 2000000)).toBe(-25); // -25%
      expect(calculateMoMChange(1000000, 0)).toBe(100);
    });

    test('ranks categories with percentage shares', () => {
      const totals = [
        { categoryId: '1', categoryName: 'Food', categoryColor: '#F00', categoryIcon: 'food', totalPaisa: 600000 },
        { categoryId: '2', categoryName: 'Rent', categoryColor: '#0F0', categoryIcon: 'home', totalPaisa: 400000 },
      ];
      const ranked = rankCategoryExpenses(totals);
      expect(ranked[0].categoryName).toBe('Food');
      expect(ranked[0].percentage).toBe(60);
      expect(ranked[1].categoryName).toBe('Rent');
      expect(ranked[1].percentage).toBe(40);
    });
  });

  describe('Recurring Rule Engine', () => {
    test('computes next run dates accurately', () => {
      const baseDate = new Date('2026-10-01T12:00:00Z').getTime();

      const nextDay = computeNextRunDate(baseDate, 'daily');
      expect(new Date(nextDay).getUTCDate()).toBe(2);

      const nextWeek = computeNextRunDate(baseDate, 'weekly');
      expect(new Date(nextWeek).getUTCDate()).toBe(8);

      const nextMonth = computeNextRunDate(baseDate, 'monthly');
      expect(new Date(nextMonth).getUTCMonth()).toBe(10); // Nov

      const nextYear = computeNextRunDate(baseDate, 'yearly');
      expect(new Date(nextYear).getUTCFullYear()).toBe(2027);
    });
  });
});
