import { expoDb } from '../../db/client';
import { accountService } from '../accounts/accountService';
import { transactionService } from '../transactions/transactionService';
import { budgetService } from '../budgets/budgetService';
import { goalService } from '../goals/goalService';
import { recurringService } from '../recurring/recurringService';
import { PROVIDER_PRESETS } from '../../theme/tokens';

export function seedDemoData(): void {
  // Clear existing
  expoDb.withTransactionSync(() => {
    expoDb.runSync('DELETE FROM transactions');
    expoDb.runSync('DELETE FROM budgets');
    expoDb.runSync('DELETE FROM goals');
    expoDb.runSync('DELETE FROM recurring_rules');
    expoDb.runSync('DELETE FROM accounts');
  });

  // 1. Create Pakistani accounts
  const meezanId = accountService.create({
    name: 'Meezan Asaan Account',
    type: 'bank',
    provider: 'meezan',
    openingBalance: 15000000, // 150,000 PKR
    color: PROVIDER_PRESETS.meezan.color,
    icon: PROVIDER_PRESETS.meezan.icon,
  });

  const hblId = accountService.create({
    name: 'HBL Freedom',
    type: 'bank',
    provider: 'hbl',
    openingBalance: 8000000, // 80,000 PKR
    color: PROVIDER_PRESETS.hbl.color,
    icon: PROVIDER_PRESETS.hbl.icon,
  });

  const sadapayId = accountService.create({
    name: 'SadaPay Personal',
    type: 'mobile_wallet',
    provider: 'sadapay',
    openingBalance: 2500000, // 25,000 PKR
    color: PROVIDER_PRESETS.sadapay.color,
    icon: PROVIDER_PRESETS.sadapay.icon,
  });

  const easypaisaId = accountService.create({
    name: 'Easypaisa Daily',
    type: 'mobile_wallet',
    provider: 'easypaisa',
    openingBalance: 1200000, // 12,000 PKR
    color: PROVIDER_PRESETS.easypaisa.color,
    icon: PROVIDER_PRESETS.easypaisa.icon,
  });

  const cashId = accountService.create({
    name: 'Wallet Cash',
    type: 'cash',
    provider: 'cash',
    openingBalance: 1500000, // 15,000 PKR
    color: PROVIDER_PRESETS.cash.color,
    icon: PROVIDER_PRESETS.cash.icon,
  });

  const now = Date.now();
  const dayMs = 24 * 3600 * 1000;

  // 2. Add realistic transactions over the last 45 days
  // Incomes
  transactionService.create({
    type: 'income',
    amount: 25000000, // 250,000 PKR
    accountId: meezanId,
    categoryId: 'cat-salary',
    note: 'Monthly Remote Dev Salary',
    date: now - 28 * dayMs,
    tags: ['salary', 'tech'],
  });

  transactionService.create({
    type: 'income',
    amount: 11000000, // 110,000 PKR
    accountId: sadapayId,
    categoryId: 'cat-upwork',
    note: 'Upwork Direct to SadaPay',
    date: now - 14 * dayMs,
    tags: ['freelance'],
  });

  transactionService.create({
    type: 'income',
    amount: 3500000, // 35,000 PKR
    accountId: easypaisaId,
    categoryId: 'cat-freelance',
    note: 'Local Client Consultation',
    date: now - 5 * dayMs,
    tags: ['consulting'],
  });

  // Transfers
  transactionService.create({
    type: 'transfer',
    amount: 5000000, // 50,000 PKR
    accountId: meezanId,
    toAccountId: sadapayId,
    categoryId: 'cat-savings',
    note: 'Monthly spending allowance',
    fee: 0,
    date: now - 25 * dayMs,
    tags: ['allowance'],
  });

  transactionService.create({
    type: 'transfer',
    amount: 1000000, // 10,000 PKR
    accountId: sadapayId,
    toAccountId: easypaisaId,
    categoryId: 'cat-expense-other',
    note: 'Top up Easypaisa for utility bill',
    fee: 5500, // 55 PKR fee
    date: now - 18 * dayMs,
    tags: ['bills'],
  });

  transactionService.create({
    type: 'transfer',
    amount: 1500000, // 15,000 PKR
    accountId: hblId,
    toAccountId: cashId,
    categoryId: 'cat-expense-other',
    note: 'ATM cash withdrawal',
    fee: 2300, // 23 PKR 1Link fee
    date: now - 10 * dayMs,
    tags: ['atm'],
  });

  // Expenses
  const sampleExpenses = [
    { cat: 'cat-rent', amount: 4500000, acc: meezanId, days: 27, note: 'House Rent via IBFT' },
    {
      cat: 'cat-bills',
      amount: 2200000,
      acc: easypaisaId,
      days: 24,
      note: 'Electricity Bill (IESCO)',
    },
    { cat: 'cat-bills', amount: 450000, acc: sadapayId, days: 22, note: 'Nayatel Fiber Internet' },
    {
      cat: 'cat-food',
      amount: 185000,
      acc: sadapayId,
      days: 20,
      note: 'Cheezious Pizza with family',
    },
    {
      cat: 'cat-shopping',
      amount: 1450000,
      acc: sadapayId,
      days: 17,
      note: 'Carrefour Monthly Groceries',
    },
    { cat: 'cat-transport', amount: 800000, acc: cashId, days: 15, note: 'Fuel PSO High Octane' },
    { cat: 'cat-health', amount: 350000, acc: sadapayId, days: 12, note: 'D-Watson Pharmacy' },
    {
      cat: 'cat-entertainment',
      amount: 250000,
      acc: sadapayId,
      days: 8,
      note: 'Cinepax Movie Tickets',
    },
    { cat: 'cat-food', amount: 95000, acc: cashId, days: 6, note: 'Savour Foods Lunch' },
    {
      cat: 'cat-food',
      amount: 120000,
      acc: easypaisaId,
      days: 4,
      note: 'Foodpanda Dinner Delivery',
    },
    { cat: 'cat-transport', amount: 750000, acc: sadapayId, days: 2, note: 'Total Parco Petrol' },
    {
      cat: 'cat-education',
      amount: 250000,
      acc: sadapayId,
      days: 1,
      note: 'Coursera & Book Purchase',
    },
  ];

  for (const exp of sampleExpenses) {
    transactionService.create({
      type: 'expense',
      amount: exp.amount,
      accountId: exp.acc,
      categoryId: exp.cat,
      note: exp.note,
      date: now - exp.days * dayMs,
    });
  }

  // 3. Budgets for current month
  const curMonth = budgetService.getCurrentMonth();
  budgetService.upsert('cat-food', 3500000, curMonth); // 35,000 PKR
  budgetService.upsert('cat-bills', 3000000, curMonth); // 30,000 PKR
  budgetService.upsert('cat-shopping', 2500000, curMonth); // 25,000 PKR
  budgetService.upsert('cat-transport', 2000000, curMonth); // 20,000 PKR
  budgetService.upsert('cat-rent', 5000000, curMonth); // 50,000 PKR

  // 4. Savings Goals
  goalService.create(
    'Umrah Pilgrimage',
    45000000,
    22500000,
    now + 120 * dayMs,
    '#10B981',
    'airplane',
  );
  goalService.create('MacBook Pro M3', 38000000, 19000000, now + 60 * dayMs, '#3B82F6', 'laptop');
  goalService.create(
    'Emergency Fund (6 Months)',
    60000000,
    42000000,
    now + 180 * dayMs,
    '#8B5CF6',
    'shield-check',
  );

  // 5. Recurring Rules
  recurringService.create({
    type: 'expense',
    amount: 4500000, // 45,000 PKR
    accountId: meezanId,
    categoryId: 'cat-rent',
    frequency: 'monthly',
    startDate: now + 3 * dayMs,
    note: 'House Rent',
  });

  recurringService.create({
    type: 'income',
    amount: 25000000, // 250,000 PKR
    accountId: meezanId,
    categoryId: 'cat-salary',
    frequency: 'monthly',
    startDate: now + 20 * dayMs,
    note: 'Monthly Salary',
  });

  recurringService.create({
    type: 'expense',
    amount: 450000, // 4,500 PKR
    accountId: sadapayId,
    categoryId: 'cat-bills',
    frequency: 'monthly',
    startDate: now + 10 * dayMs,
    note: 'Nayatel Fiber Internet Bill',
  });

  // Final check to guarantee balance consistency
  transactionService.recalculateAllBalances();
}
