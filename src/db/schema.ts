import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const accounts = sqliteTable('accounts', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull(), // 'mobile_wallet' | 'bank' | 'cash' | 'other'
  provider: text('provider').notNull(), // 'easypaisa' | 'jazzcash' | 'sadapay' | 'nayapay' | 'hbl' | 'meezan' | 'ubl' | 'allied' | 'cash' | 'custom'
  openingBalance: integer('opening_balance').notNull().default(0), // in paisas
  currentBalance: integer('current_balance').notNull().default(0), // cached in paisas, maintained atomically
  color: text('color').notNull().default('#0F766E'),
  icon: text('icon').notNull().default('wallet'),
  isArchived: integer('is_archived').notNull().default(0), // 0 = active, 1 = archived
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull(),
});

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  type: text('type').notNull(), // 'income' | 'expense'
  icon: text('icon').notNull().default('tag'),
  color: text('color').notNull().default('#10B981'),
  isDefault: integer('is_default').notNull().default(0),
});

export const transactions = sqliteTable('transactions', {
  id: text('id').primaryKey(),
  type: text('type').notNull(), // 'income' | 'expense' | 'transfer'
  amount: integer('amount').notNull(), // in paisas (positive integer)
  accountId: text('account_id')
    .notNull()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  toAccountId: text('to_account_id').references(() => accounts.id, { onDelete: 'set null' }),
  categoryId: text('category_id')
    .notNull()
    .references(() => categories.id),
  fee: integer('fee').notNull().default(0), // in paisas, recorded if transfer has fee
  note: text('note'),
  date: integer('date').notNull(), // unix timestamp in milliseconds
  tags: text('tags').default('[]'), // JSON string array
  recurringRuleId: text('recurring_rule_id'),
  transferParentId: text('transfer_parent_id'),
  createdAt: integer('created_at').notNull(),
});

export const budgets = sqliteTable('budgets', {
  id: text('id').primaryKey(),
  categoryId: text('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'cascade' }),
  amount: integer('amount').notNull(), // in paisas
  month: text('month').notNull(), // YYYY-MM
});

export const goals = sqliteTable('goals', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  targetAmount: integer('target_amount').notNull(), // in paisas
  currentAmount: integer('current_amount').notNull().default(0), // in paisas
  targetDate: integer('target_date').notNull(), // unix timestamp in ms
  color: text('color').notNull().default('#10B981'),
  icon: text('icon').notNull().default('flag'),
  isCompleted: integer('is_completed').notNull().default(0),
  createdAt: integer('created_at').notNull(),
});

export const recurringRules = sqliteTable('recurring_rules', {
  id: text('id').primaryKey(),
  type: text('type').notNull(), // 'income' | 'expense' | 'transfer'
  amount: integer('amount').notNull(), // in paisas
  accountId: text('account_id')
    .notNull()
    .references(() => accounts.id, { onDelete: 'cascade' }),
  toAccountId: text('to_account_id').references(() => accounts.id, { onDelete: 'set null' }),
  categoryId: text('category_id')
    .notNull()
    .references(() => categories.id),
  frequency: text('frequency').notNull(), // 'daily' | 'weekly' | 'monthly' | 'yearly'
  nextRunDate: integer('next_run_date').notNull(), // unix ms
  lastRunDate: integer('last_run_date'), // unix ms
  isActive: integer('is_active').notNull().default(1),
  note: text('note'),
  createdAt: integer('created_at').notNull(),
});

// Infer types
export type Account = typeof accounts.$inferSelect;
export type NewAccount = typeof accounts.$inferInsert;

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

export type Transaction = typeof transactions.$inferSelect;
export type NewTransaction = typeof transactions.$inferInsert;

export type Budget = typeof budgets.$inferSelect;
export type NewBudget = typeof budgets.$inferInsert;

export type Goal = typeof goals.$inferSelect;
export type NewGoal = typeof goals.$inferInsert;

export type RecurringRule = typeof recurringRules.$inferSelect;
export type NewRecurringRule = typeof recurringRules.$inferInsert;
