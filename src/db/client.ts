import { openDatabaseSync } from 'expo-sqlite';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as schema from './schema';
import { DEFAULT_CATEGORIES } from '../theme/tokens';

const DATABASE_NAME = 'paisatrack.db';

export const expoDb = openDatabaseSync(DATABASE_NAME);
export const db = drizzle(expoDb, { schema });

/**
 * Initializes database tables, indexes, and default categories.
 * Runs atomically on app startup.
 */
export function initializeDatabase(): void {
  // Enable foreign keys and WAL mode for high performance and durability
  expoDb.execSync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      provider TEXT NOT NULL,
      opening_balance INTEGER NOT NULL DEFAULT 0,
      current_balance INTEGER NOT NULL DEFAULT 0,
      color TEXT NOT NULL DEFAULT '#0F766E',
      icon TEXT NOT NULL DEFAULT 'wallet',
      is_archived INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'tag',
      color TEXT NOT NULL DEFAULT '#10B981',
      is_default INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id TEXT PRIMARY KEY NOT NULL,
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      to_account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
      category_id TEXT NOT NULL REFERENCES categories(id),
      fee INTEGER NOT NULL DEFAULT 0,
      note TEXT,
      date INTEGER NOT NULL,
      tags TEXT DEFAULT '[]',
      recurring_rule_id TEXT,
      transfer_parent_id TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id TEXT PRIMARY KEY NOT NULL,
      category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
      amount INTEGER NOT NULL,
      month TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goals (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      target_amount INTEGER NOT NULL,
      current_amount INTEGER NOT NULL DEFAULT 0,
      target_date INTEGER NOT NULL,
      color TEXT NOT NULL DEFAULT '#10B981',
      icon TEXT NOT NULL DEFAULT 'flag',
      is_completed INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recurring_rules (
      id TEXT PRIMARY KEY NOT NULL,
      type TEXT NOT NULL,
      amount INTEGER NOT NULL,
      account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
      to_account_id TEXT REFERENCES accounts(id) ON DELETE SET NULL,
      category_id TEXT NOT NULL REFERENCES categories(id),
      frequency TEXT NOT NULL,
      next_run_date INTEGER NOT NULL,
      last_run_date INTEGER,
      is_active INTEGER NOT NULL DEFAULT 1,
      note TEXT,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date DESC);
    CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions(account_id);
    CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);
    CREATE INDEX IF NOT EXISTS idx_budgets_month ON budgets(month);
    CREATE INDEX IF NOT EXISTS idx_recurring_next_run ON recurring_rules(next_run_date, is_active);
  `);

  // Seed default categories if none exist
  const existingCategories = expoDb.getAllSync<{ count: number }>(
    'SELECT count(*) as count FROM categories;',
  );

  if (existingCategories[0]?.count === 0) {
    for (const cat of DEFAULT_CATEGORIES) {
      expoDb.runSync(
        `INSERT INTO categories (id, name, type, icon, color, is_default)
         VALUES (?, ?, ?, ?, ?, 1);`,
        [cat.id, cat.name, cat.type, cat.icon, cat.color],
      );
    }
  }
}
