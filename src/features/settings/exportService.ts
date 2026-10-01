import { Paths, File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { expoDb } from '../../db/client';
import { transactionService } from '../transactions/transactionService';

export const exportService = {
  /**
   * Exports all transactions to a CSV file and prompts the native share sheet.
   */
  async exportTransactionsToCSV(): Promise<boolean> {
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      throw new Error('Sharing is not available on this device');
    }

    const txns = expoDb.getAllSync<{
      id: string;
      date: number;
      type: string;
      accountName: string;
      toAccountName: string | null;
      categoryName: string;
      amount: number;
      fee: number;
      note: string | null;
      tags: string;
    }>(`
      SELECT 
        t.id,
        t.date,
        t.type,
        a.name as accountName,
        ta.name as toAccountName,
        c.name as categoryName,
        t.amount,
        t.fee,
        t.note,
        t.tags
      FROM transactions t
      JOIN accounts a ON t.account_id = a.id
      LEFT JOIN accounts ta ON t.to_account_id = ta.id
      JOIN categories c ON t.category_id = c.id
      ORDER BY t.date DESC
    `);

    // Build CSV string
    const headers = [
      'ID',
      'Date',
      'Type',
      'Account',
      'Destination Account',
      'Category',
      'Amount (PKR)',
      'Fee (PKR)',
      'Note',
      'Tags',
    ];
    const rows = txns.map(t => {
      const dateStr = new Date(t.date).toISOString().split('T')[0];
      const amountPkr = (t.amount / 100).toFixed(2);
      const feePkr = (t.fee / 100).toFixed(2);
      const safeNote = `"${(t.note || '').replace(/"/g, '""')}"`;
      const safeTags = `"${(t.tags || '[]').replace(/"/g, '""')}"`;
      return [
        t.id,
        dateStr,
        t.type,
        `"${t.accountName}"`,
        t.toAccountName ? `"${t.toAccountName}"` : '',
        `"${t.categoryName}"`,
        amountPkr,
        feePkr,
        safeNote,
        safeTags,
      ].join(',');
    });

    const csvContent = [headers.join(','), ...rows].join('\n');
    const fileName = `paisatrack_transactions_${Date.now()}.csv`;
    const targetFile = new File(Paths.cache, fileName);
    targetFile.create();
    targetFile.write(csvContent);

    await Sharing.shareAsync(targetFile.uri, {
      mimeType: 'text/csv',
      dialogTitle: 'Export Transactions CSV',
      UTI: 'public.comma-separated-values-text',
    });

    return true;
  },

  /**
   * Generates a complete JSON backup of all accounts, categories, transactions, budgets, goals, and recurring rules.
   */
  async exportFullBackupJSON(): Promise<boolean> {
    const isAvailable = await Sharing.isAvailableAsync();
    if (!isAvailable) {
      throw new Error('Sharing is not available on this device');
    }

    const accounts = expoDb.getAllSync('SELECT * FROM accounts');
    const categories = expoDb.getAllSync('SELECT * FROM categories');
    const transactions = expoDb.getAllSync('SELECT * FROM transactions');
    const budgets = expoDb.getAllSync('SELECT * FROM budgets');
    const goals = expoDb.getAllSync('SELECT * FROM goals');
    const recurringRules = expoDb.getAllSync('SELECT * FROM recurring_rules');

    const backupData = {
      app: 'PaisaTrack',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        accounts,
        categories,
        transactions,
        budgets,
        goals,
        recurringRules,
      },
    };

    const jsonContent = JSON.stringify(backupData, null, 2);
    const fileName = `paisatrack_backup_${Date.now()}.json`;
    const targetFile = new File(Paths.cache, fileName);
    targetFile.create();
    targetFile.write(jsonContent);

    await Sharing.shareAsync(targetFile.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Export PaisaTrack Full Backup',
      UTI: 'public.json',
    });

    return true;
  },

  /**
   * Picks a backup JSON file from the device and restores all tables atomically.
   */
  async restoreBackupFromJSON(): Promise<{ success: boolean; message: string }> {
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/json',
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return { success: false, message: 'Restore cancelled' };
    }

    const fileUri = result.assets[0].uri;
    const pickedFile = new File(fileUri);
    const content = await pickedFile.text();

    const parsed = JSON.parse(content);
    if (!parsed || parsed.app !== 'PaisaTrack' || !parsed.data) {
      throw new Error('Invalid PaisaTrack backup file');
    }

    const { accounts, categories, transactions, budgets, goals, recurringRules } = parsed.data;

    expoDb.withTransactionSync(() => {
      // Clear existing records
      expoDb.runSync('DELETE FROM transactions');
      expoDb.runSync('DELETE FROM budgets');
      expoDb.runSync('DELETE FROM goals');
      expoDb.runSync('DELETE FROM recurring_rules');
      expoDb.runSync('DELETE FROM accounts');
      expoDb.runSync('DELETE FROM categories');

      // Restore categories
      if (Array.isArray(categories)) {
        for (const c of categories) {
          expoDb.runSync(
            'INSERT INTO categories (id, name, type, icon, color, is_default) VALUES (?, ?, ?, ?, ?, ?)',
            [c.id, c.name, c.type, c.icon, c.color, c.is_default ?? 0],
          );
        }
      }

      // Restore accounts
      if (Array.isArray(accounts)) {
        for (const a of accounts) {
          expoDb.runSync(
            `INSERT INTO accounts (id, name, type, provider, opening_balance, current_balance, color, icon, is_archived, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              a.id,
              a.name,
              a.type,
              a.provider,
              a.opening_balance,
              a.current_balance,
              a.color,
              a.icon,
              a.is_archived ?? 0,
              a.created_at,
              a.updated_at,
            ],
          );
        }
      }

      // Restore transactions
      if (Array.isArray(transactions)) {
        for (const t of transactions) {
          expoDb.runSync(
            `INSERT INTO transactions (id, type, amount, account_id, to_account_id, category_id, fee, note, date, tags, recurring_rule_id, transfer_parent_id, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              t.id,
              t.type,
              t.amount,
              t.account_id,
              t.to_account_id,
              t.category_id,
              t.fee ?? 0,
              t.note,
              t.date,
              t.tags ?? '[]',
              t.recurring_rule_id,
              t.transfer_parent_id,
              t.created_at,
            ],
          );
        }
      }

      // Restore budgets
      if (Array.isArray(budgets)) {
        for (const b of budgets) {
          expoDb.runSync(
            'INSERT INTO budgets (id, category_id, amount, month) VALUES (?, ?, ?, ?)',
            [b.id, b.category_id, b.amount, b.month],
          );
        }
      }

      // Restore goals
      if (Array.isArray(goals)) {
        for (const g of goals) {
          expoDb.runSync(
            `INSERT INTO goals (id, name, target_amount, current_amount, target_date, color, icon, is_completed, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              g.id,
              g.name,
              g.target_amount,
              g.current_amount ?? 0,
              g.targetDate ?? g.target_date,
              g.color,
              g.icon,
              g.is_completed ?? 0,
              g.created_at,
            ],
          );
        }
      }

      // Restore recurring rules
      if (Array.isArray(recurringRules)) {
        for (const r of recurringRules) {
          expoDb.runSync(
            `INSERT INTO recurring_rules (id, type, amount, account_id, to_account_id, category_id, frequency, next_run_date, last_run_date, is_active, note, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              r.id,
              r.type,
              r.amount,
              r.account_id,
              r.to_account_id,
              r.category_id,
              r.frequency,
              r.next_run_date,
              r.last_run_date,
              r.is_active ?? 1,
              r.note,
              r.created_at,
            ],
          );
        }
      }

      // Ensure all account balances match transactions
      transactionService.recalculateAllBalances();
    });

    return { success: true, message: 'Backup restored successfully!' };
  },
};
