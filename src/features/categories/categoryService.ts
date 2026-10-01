import { expoDb } from '../../db/client';
import { Category } from '../../db/schema';
import { generateUUID } from '../transactions/transactionService';

export const categoryService = {
  getAll(type?: 'income' | 'expense'): Category[] {
    if (type) {
      return expoDb.getAllSync<Category>(
        'SELECT * FROM categories WHERE type = ? ORDER BY is_default DESC, name ASC',
        [type],
      );
    }
    return expoDb.getAllSync<Category>(
      'SELECT * FROM categories ORDER BY is_default DESC, name ASC',
    );
  },

  getById(id: string): Category | null {
    const res = expoDb.getAllSync<Category>('SELECT * FROM categories WHERE id = ?', [id]);
    return res[0] || null;
  },

  create(name: string, type: 'income' | 'expense', icon: string, color: string): string {
    const id = generateUUID();
    expoDb.runSync(
      `INSERT INTO categories (id, name, type, icon, color, is_default) VALUES (?, ?, ?, ?, ?, 0)`,
      [id, name, type, icon, color],
    );
    return id;
  },
};
