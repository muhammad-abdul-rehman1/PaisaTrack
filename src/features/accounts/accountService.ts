import { expoDb } from '../../db/client';
import { Account } from '../../db/schema';
import { generateUUID, transactionService } from '../transactions/transactionService';

export interface CreateAccountParams {
  name: string;
  type: 'mobile_wallet' | 'bank' | 'cash' | 'other';
  provider: string;
  openingBalance: number; // in paisas
  color: string;
  icon: string;
}

export interface UpdateAccountParams {
  name?: string;
  type?: 'mobile_wallet' | 'bank' | 'cash' | 'other';
  provider?: string;
  openingBalance?: number;
  color?: string;
  icon?: string;
  isArchived?: number;
}

function mapAccountRow(row: any): Account {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    provider: row.provider,
    openingBalance: Number(row.openingBalance ?? row.opening_balance ?? 0),
    currentBalance: Number(row.currentBalance ?? row.current_balance ?? 0),
    color: row.color,
    icon: row.icon,
    isArchived: Number(row.isArchived ?? row.is_archived ?? 0),
    createdAt: Number(row.createdAt ?? row.created_at ?? 0),
    updatedAt: Number(row.updatedAt ?? row.updated_at ?? 0),
  };
}

export const accountService = {
  getAll(includeArchived = false): Account[] {
    const query = includeArchived
      ? 'SELECT * FROM accounts ORDER BY created_at ASC'
      : 'SELECT * FROM accounts WHERE is_archived = 0 ORDER BY created_at ASC';
    const rows = expoDb.getAllSync<any>(query);
    return rows.map(mapAccountRow);
  },

  getById(id: string): Account | null {
    const res = expoDb.getAllSync<any>('SELECT * FROM accounts WHERE id = ?', [id]);
    return res[0] ? mapAccountRow(res[0]) : null;
  },

  create(params: CreateAccountParams): string {
    const id = generateUUID();
    const now = Date.now();

    expoDb.runSync(
      `INSERT INTO accounts (
        id, name, type, provider, opening_balance, current_balance, color, icon, is_archived, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [
        id,
        params.name,
        params.type,
        params.provider,
        params.openingBalance,
        params.openingBalance, // Initial current_balance matches opening_balance
        params.color,
        params.icon,
        now,
        now,
      ],
    );

    return id;
  },

  update(id: string, params: UpdateAccountParams): void {
    const current = this.getById(id);
    if (!current) return;

    const openingBalanceChanged =
      params.openingBalance !== undefined && params.openingBalance !== current.openingBalance;

    const now = Date.now();
    const name = params.name ?? current.name;
    const type = params.type ?? current.type;
    const provider = params.provider ?? current.provider;
    const openingBalance = params.openingBalance ?? current.openingBalance;
    const color = params.color ?? current.color;
    const icon = params.icon ?? current.icon;
    const isArchived = params.isArchived ?? current.isArchived;

    expoDb.runSync(
      `UPDATE accounts SET 
        name = ?, type = ?, provider = ?, opening_balance = ?, color = ?, icon = ?, is_archived = ?, updated_at = ?
       WHERE id = ?`,
      [name, type, provider, openingBalance, color, icon, isArchived, now, id],
    );

    if (openingBalanceChanged) {
      transactionService.recalculateAllBalances();
    }
  },

  archive(id: string, archive = true): void {
    expoDb.runSync('UPDATE accounts SET is_archived = ?, updated_at = ? WHERE id = ?', [
      archive ? 1 : 0,
      Date.now(),
      id,
    ]);
  },

  delete(id: string): void {
    expoDb.withTransactionSync(() => {
      // First delete associated transactions
      expoDb.runSync('DELETE FROM transactions WHERE account_id = ? OR to_account_id = ?', [
        id,
        id,
      ]);
      expoDb.runSync('DELETE FROM accounts WHERE id = ?', [id]);
    });
  },

  getTotalNetWorth(): number {
    const res = expoDb.getAllSync<{ netWorth: number }>(
      'SELECT COALESCE(SUM(current_balance), 0) as netWorth FROM accounts WHERE is_archived = 0',
    );
    return res[0]?.netWorth || 0;
  },
};
