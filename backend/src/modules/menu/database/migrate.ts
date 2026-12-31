import { QueryTypes } from 'sequelize';
import type { StaffDatabase } from '../../staff/staff.types.ts';
import { migrateMenuItems } from './migrate-items.ts';
import { migrateMenuImages } from './migrate-images.ts';

export async function migrateMenuDatabase(database: StaffDatabase): Promise<void> {
  await migrateMenuCategories(database);
  await migrateMenuItems(database);
  await migrateMenuImages(database);
}

export const defaultMenuCategories = [
  { id: 'starters', name: 'Starters' },
  { id: 'soups', name: 'Soups' },
  { id: 'salads', name: 'Salads' },
  { id: 'main-course', name: 'Main course' },
  { id: 'breads', name: 'Breads' },
  { id: 'rice-biryani', name: 'Rice & biryani' },
  { id: 'snacks', name: 'Snacks' },
  { id: 'breakfast', name: 'Breakfast' },
  { id: 'desserts', name: 'Desserts' },
  { id: 'drinks', name: 'Drinks' },
];

export async function migrateMenuCategories({ sequelize }: StaffDatabase): Promise<void> {
  await sequelize.transaction(async transaction => {
    await sequelize.query('SELECT pg_advisory_xact_lock(736482911)', { transaction });
    await sequelize.query(`CREATE TABLE IF NOT EXISTS menu_schema_migrations (
      name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()
    )`, { transaction });
    const applied = await sequelize.query<{ name: string }>(
      "SELECT name FROM menu_schema_migrations WHERE name = '001_menu_categories'",
      { type: QueryTypes.SELECT, transaction },
    );
    if (applied.length) return;
    await sequelize.query(`CREATE TABLE IF NOT EXISTS menu_categories (
      id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 100),
      name text NOT NULL CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 60),
      sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS menu_categories_normalized_name ON menu_categories(lower(btrim(name)));`, { transaction });
    for (const [sortOrder, category] of defaultMenuCategories.entries()) {
      await sequelize.query(`INSERT INTO menu_categories(id, name, sort_order)
        VALUES (:id, :name, :sortOrder) ON CONFLICT DO NOTHING`, {
        replacements: { ...category, sortOrder }, transaction,
      });
    }
    await sequelize.query("INSERT INTO menu_schema_migrations(name) VALUES ('001_menu_categories')", { transaction });
  });
}
