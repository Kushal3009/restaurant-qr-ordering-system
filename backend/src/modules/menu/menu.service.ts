import { QueryTypes, UniqueConstraintError } from 'sequelize';
import type { Transaction } from 'sequelize';
import { z } from 'zod';
import type { StaffDatabase } from '../staff/staff.types.ts';
import { StaffError } from '../staff/staff.types.ts';
import type { StaffService } from '../staff/services/staff.service.ts';

export const menuId = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
export const saveItemSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500),
  category: z.object({ id: menuId, name: z.string().trim().min(1).max(60) }).strict(),
  price: z.number().int().min(0).max(99_999_999),
  dietary: z.enum(['VEG', 'NON_VEG', 'UNSPECIFIED']),
  available: z.boolean(),
}).strict();
export interface MenuItem {
  id: string; name: string; description: string; categoryId: string;
  price: number; dietary: string; available: boolean; isSample: boolean;
}
export interface Category { id: string; name: string }

export function createMenuService(database: StaffDatabase, staff: StaffService) {
  const { sequelize } = database;
  async function lockItem(id: string, transaction: Transaction) {
    const rows = await sequelize.query<{ id: string }>('SELECT id FROM menu_items WHERE id = :id FOR UPDATE', {
      replacements: { id }, type: QueryTypes.SELECT, transaction,
    });
    if (!rows.length) throw new StaffError(404, 'Dish was not found.');
  }
  async function saveItem(sessionId: string, id: string, input: z.infer<typeof saveItemSchema>, create: boolean) {
    try {
      return await staff.adminTransaction(sessionId, async (_actor, transaction) => {
        const existing = await sequelize.query<{ id: string }>('SELECT id FROM menu_items WHERE id = :id FOR UPDATE', {
          replacements: { id }, type: QueryTypes.SELECT, transaction,
        });
        if (create && existing.length) throw new StaffError(409, 'This dish is already saved. Reload the menu before trying again.');
        if (!create && !existing.length) throw new StaffError(404, 'Dish was not found.');
        // Resolve a local draft category without renaming existing shared categories.
        await sequelize.query(`INSERT INTO menu_categories(id, name, sort_order)
          VALUES (:id, :name, 100) ON CONFLICT DO NOTHING`, {
          replacements: input.category, transaction,
        });
        const categories = await sequelize.query<Category>(`SELECT id, name FROM menu_categories
          WHERE id = :id OR lower(btrim(name)) = lower(btrim(:name))
          ORDER BY (id = :id) DESC LIMIT 1`, {
          replacements: input.category, type: QueryTypes.SELECT, transaction,
        });
        const category = categories[0];
        if (!category) throw new StaffError(409, 'The category changed. Reload the menu and try again.');
        const replacements = { ...input, categoryId: category.id, id };
        const rows = await sequelize.query<MenuItem>(create ? `INSERT INTO menu_items
          (id, name, description, category_id, price_paise, dietary, available, is_sample, sort_order)
          VALUES (:id, :name, :description, :categoryId, :price, :dietary, :available, false, 100)
          RETURNING id, name, description, category_id AS "categoryId", price_paise AS price, dietary, available, is_sample AS "isSample"`
          : `UPDATE menu_items SET name=:name, description=:description, category_id=:categoryId,
            price_paise=:price, dietary=:dietary, available=:available, is_sample=false, updated_at=now()
            WHERE id=:id RETURNING id, name, description, category_id AS "categoryId", price_paise AS price,
            dietary, available, is_sample AS "isSample"`, { replacements, type: QueryTypes.SELECT, transaction });
        return { item: rows[0], category };
      });
    } catch (error) {
      if (error instanceof UniqueConstraintError) throw new StaffError(409, 'A dish with that name already exists in this category.');
      throw error;
    }
  }
  return { saveItem, lockItem };
}
