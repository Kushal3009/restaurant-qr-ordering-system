import { QueryTypes } from 'sequelize';
import type { StaffDatabase } from '../../staff/staff.types.ts';

// Starter data only. Prices are sample INR amounts stored as integer paise.
const sampleItems = [
  { id: 'paneer-tikka', name: 'Paneer tikka', categoryId: 'starters', price: 22000, dietary: 'VEG', description: 'Paneer cubes marinated in spices and grilled with peppers.' },
  { id: 'chicken-tikka', name: 'Chicken tikka', categoryId: 'starters', price: 28000, dietary: 'NON_VEG', description: 'Spiced chicken pieces grilled until tender.' },
  { id: 'tomato-soup', name: 'Tomato soup', categoryId: 'soups', price: 10000, dietary: 'VEG', description: 'Warm tomato soup with herbs.' },
  { id: 'sweet-corn-soup', name: 'Sweet corn soup', categoryId: 'soups', price: 11000, dietary: 'VEG', description: 'Sweet corn and vegetables in a light broth.' },
  { id: 'green-salad', name: 'Green salad', categoryId: 'salads', price: 9000, dietary: 'VEG', description: 'Fresh cucumber, tomato, onion, and greens.' },
  { id: 'cucumber-raita', name: 'Cucumber raita', categoryId: 'salads', price: 8000, dietary: 'VEG', description: 'Yogurt with cucumber and roasted cumin.' },
  { id: 'paneer-butter-masala', name: 'Paneer butter masala', categoryId: 'main-course', price: 26000, dietary: 'VEG', description: 'Paneer in a creamy tomato and butter gravy.' },
  { id: 'chicken-masala', name: 'Chicken masala', categoryId: 'main-course', price: 30000, dietary: 'NON_VEG', description: 'Chicken cooked in an onion and tomato masala.' },
  { id: 'tandoori-roti', name: 'Tandoori roti', categoryId: 'breads', price: 2500, dietary: 'VEG', description: 'Whole wheat bread cooked in a tandoor.' },
  { id: 'butter-naan', name: 'Butter naan', categoryId: 'breads', price: 5000, dietary: 'VEG', description: 'Soft tandoor bread finished with butter.' },
  { id: 'vegetable-biryani', name: 'Vegetable biryani', categoryId: 'rice-biryani', price: 22000, dietary: 'VEG', description: 'Fragrant basmati rice with mixed vegetables and spices.' },
  { id: 'chicken-biryani', name: 'Chicken biryani', categoryId: 'rice-biryani', price: 28000, dietary: 'NON_VEG', description: 'Spiced basmati rice layered with chicken.' },
  { id: 'vegetable-sandwich', name: 'Vegetable sandwich', categoryId: 'snacks', price: 10000, dietary: 'VEG', description: 'A sandwich filled with fresh vegetables and chutney.' },
  { id: 'french-fries', name: 'French fries', categoryId: 'snacks', price: 9000, dietary: 'VEG', description: 'Golden potato fries seasoned with salt.' },
  { id: 'masala-dosa', name: 'Masala dosa', categoryId: 'breakfast', price: 10000, dietary: 'VEG', description: 'Crisp dosa filled with spiced potato, served with sambar and chutney.' },
  { id: 'idli-sambar', name: 'Idli sambar', categoryId: 'breakfast', price: 8000, dietary: 'VEG', description: 'Steamed rice cakes with sambar and chutney.' },
  { id: 'gulab-jamun', name: 'Gulab jamun', categoryId: 'desserts', price: 7000, dietary: 'VEG', description: 'Two soft milk dumplings soaked in sugar syrup.' },
  { id: 'vanilla-ice-cream', name: 'Vanilla ice cream', categoryId: 'desserts', price: 8000, dietary: 'VEG', description: 'A serving of vanilla ice cream.' },
  { id: 'masala-chai', name: 'Masala chai', categoryId: 'drinks', price: 2500, dietary: 'VEG', description: 'Milk tea brewed with aromatic spices.' },
  { id: 'fresh-lime-soda', name: 'Fresh lime soda', categoryId: 'drinks', price: 6000, dietary: 'VEG', description: 'Fresh lime juice with chilled soda.' },
];

export async function migrateMenuItems({ sequelize }: StaffDatabase): Promise<void> {
  await sequelize.transaction(async transaction => {
    await sequelize.query('SELECT pg_advisory_xact_lock(736482911)', { transaction });
    const applied = await sequelize.query<{ name: string }>(
      "SELECT name FROM menu_schema_migrations WHERE name = '002_menu_items'",
      { type: QueryTypes.SELECT, transaction },
    );
    if (applied.length) return;
    await sequelize.query(`CREATE TABLE IF NOT EXISTS menu_items (
      id text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 100),
      category_id text NOT NULL REFERENCES menu_categories(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
      name text NOT NULL CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 100),
      description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
      price_paise integer NOT NULL CHECK (price_paise BETWEEN 0 AND 99999999),
      dietary text NOT NULL CHECK (dietary IN ('VEG', 'NON_VEG', 'UNSPECIFIED')),
      available boolean NOT NULL DEFAULT true,
      is_sample boolean NOT NULL DEFAULT false,
      sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE UNIQUE INDEX IF NOT EXISTS menu_items_category_normalized_name ON menu_items(category_id, lower(btrim(name)));`, { transaction });
    for (const [sortOrder, item] of sampleItems.entries()) {
      await sequelize.query(`INSERT INTO menu_items(id, category_id, name, description, price_paise, dietary, available, is_sample, sort_order)
        VALUES (:id, :categoryId, :name, :description, :price, :dietary, true, true, :sortOrder)
        ON CONFLICT DO NOTHING`, { replacements: { ...item, sortOrder }, transaction });
    }
    await sequelize.query("INSERT INTO menu_schema_migrations(name) VALUES ('002_menu_items')", { transaction });
  });
}
