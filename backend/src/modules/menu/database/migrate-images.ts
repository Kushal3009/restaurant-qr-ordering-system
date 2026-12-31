import { QueryTypes } from 'sequelize';
import type { StaffDatabase } from '../../staff/staff.types.ts';

export async function migrateMenuImages({ sequelize }: StaffDatabase): Promise<void> {
  await sequelize.transaction(async transaction => {
    await sequelize.query('SELECT pg_advisory_xact_lock(736482911)', { transaction });
    const applied = await sequelize.query(
      "SELECT name FROM menu_schema_migrations WHERE name = '003_menu_images'",
      { type: QueryTypes.SELECT, transaction },
    );
    if (applied.length) return;
    await sequelize.query(`CREATE TABLE menu_item_images (
      id uuid PRIMARY KEY,
      item_id text NOT NULL REFERENCES menu_items(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
      status text NOT NULL CHECK (status IN ('PROCESSING', 'READY')),
      original_mime text NOT NULL CHECK (original_mime IN ('image/jpeg','image/png','image/webp')),
      original_bytes integer NOT NULL CHECK (original_bytes > 0),
      width integer NOT NULL CHECK (width > 0),
      height integer NOT NULL CHECK (height > 0),
      variants jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(variants) = 'array'),
      is_cover boolean NOT NULL DEFAULT false CHECK (NOT is_cover OR status = 'READY'),
      sort_order integer NOT NULL CHECK (sort_order >= 0),
      created_at timestamptz NOT NULL DEFAULT now(),
      CHECK (status <> 'READY' OR jsonb_array_length(variants) BETWEEN 1 AND 3)
    );
    CREATE INDEX menu_item_images_item_order ON menu_item_images(item_id, sort_order, created_at);
    CREATE UNIQUE INDEX menu_item_images_one_cover ON menu_item_images(item_id) WHERE is_cover;
    CREATE TABLE menu_image_cleanup (
      image_id uuid PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now()
    );
    INSERT INTO menu_schema_migrations(name) VALUES ('003_menu_images');`, { transaction });
  });
}
