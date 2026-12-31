import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { QueryTypes } from 'sequelize';
import type { Transaction } from 'sequelize';
import { z } from 'zod';
import { logger } from '../../logger/logger.ts';
import { StaffError } from '../staff/staff.types.ts';
import type { StaffDatabase } from '../staff/staff.types.ts';
import type { StaffService } from '../staff/services/staff.service.ts';
import { createMenuService } from './menu.service.ts';
import { MAX_PHOTOS } from './image.storage.ts';
import type { ImageStorage, ImageVariant } from './image.storage.ts';

interface ImageRow {
  id: string; item_id: string; status: 'PROCESSING' | 'READY';
  original_mime: string; original_bytes: number; width: number; height: number;
  variants: ImageVariant[]; is_cover: boolean; sort_order: number; created_at: Date;
}
export function imageDto(row: ImageRow) {
  return { id: row.id, itemId: row.item_id, width: row.width, height: row.height,
    originalBytes: row.original_bytes, isCover: row.is_cover, position: row.sort_order,
    originalUrl: `/api/admin/menu/items/${row.item_id}/images/${row.id}/original`,
    variants: row.variants.map(variant => ({ width: variant.width, height: variant.height,
      webpBytes: variant.webpBytes, jpegBytes: variant.jpegBytes,
      webp: `/api/media/menu/${row.id}/${variant.key}.webp`, jpeg: `/api/media/menu/${row.id}/${variant.key}.jpg` })),
  };
}
export function createImageService(database: StaffDatabase, staff: StaffService, storage: ImageStorage) {
  const { sequelize } = database;
  const menu = createMenuService(database, staff);
  async function all(itemId?: string, transaction?: Transaction) {
    const rows = await sequelize.query<ImageRow>(`SELECT * FROM menu_item_images WHERE status='READY'
      ${itemId ? 'AND item_id=:itemId' : ''} ORDER BY sort_order, created_at, id`, {
      replacements: { itemId }, type: QueryTypes.SELECT, ...(transaction && { transaction }),
    });
    return rows.map(imageDto);
  }
  async function find(itemId: string, id: string, transaction?: Transaction) {
    const rows = await sequelize.query<ImageRow>(`SELECT * FROM menu_item_images
      WHERE id=:id AND item_id=:itemId AND status='READY'`, {
      replacements: { itemId, id }, type: QueryTypes.SELECT, ...(transaction && { transaction }),
    });
    if (!rows.length) throw new StaffError(404, 'Photo was not found.');
    return rows[0];
  }
  async function drainCleanup() {
    const entries = await sequelize.query<{ image_id: string }>('SELECT image_id FROM menu_image_cleanup LIMIT 100', { type: QueryTypes.SELECT });
    for (const entry of entries) {
      try {
        await storage.remove(entry.image_id);
        await sequelize.query('DELETE FROM menu_image_cleanup WHERE image_id=:id', { replacements: { id: entry.image_id } });
      } catch { logger.warn('Photo file cleanup will be retried by media:cleanup.'); }
    }
  }
  async function upload(sessionId: string, itemId: string, file: Express.Multer.File) {
    const id = randomUUID(); let reserved = false; let committed = false;
    try {
      const info = await storage.inspect(file.path, file.mimetype);
      await staff.adminTransaction(sessionId, async (_actor, transaction) => {
        await menu.lockItem(itemId, transaction);
        const [count] = await sequelize.query<{ total: number; position: number }>(`SELECT count(*)::int AS total,
          coalesce(max(sort_order), -1)::int + 1 AS position FROM menu_item_images WHERE item_id=:itemId`, {
          replacements: { itemId }, type: QueryTypes.SELECT, transaction,
        });
        if (count.total >= MAX_PHOTOS) throw new StaffError(409, 'A dish can have up to 10 photos. Remove a photo before adding another.');
        await sequelize.query(`INSERT INTO menu_item_images
          (id,item_id,status,original_mime,original_bytes,width,height,sort_order)
          VALUES (:id,:itemId,'PROCESSING',:mime,:bytes,:width,:height,:position)`, {
          replacements: { id, itemId, mime: info.mime, bytes: file.size, width: info.width, height: info.height, position: count.position }, transaction,
        });
      });
      reserved = true;
      let variants: ImageVariant[];
      try { variants = await storage.generate(id, file.path, info.width); }
      catch (error) {
        if (error && typeof error === 'object' && 'code' in error) throw error;
        throw new StaffError(415, 'This photo could not be processed. Export it as a new JPEG, PNG, or WebP image and try again.');
      }
      const image = await staff.adminTransaction(sessionId, async (_actor, transaction) => {
        await menu.lockItem(itemId, transaction);
        const [cover] = await sequelize.query<{ exists: boolean }>(`SELECT EXISTS(
          SELECT 1 FROM menu_item_images WHERE item_id=:itemId AND is_cover) AS exists`, {
          replacements: { itemId }, type: QueryTypes.SELECT, transaction,
        });
        const rows = await sequelize.query<ImageRow>(`UPDATE menu_item_images SET status='READY',
          variants=CAST(:variants AS jsonb), is_cover=:isCover WHERE id=:id AND status='PROCESSING' RETURNING *`, {
          replacements: { id, variants: JSON.stringify(variants), isCover: !cover.exists }, type: QueryTypes.SELECT, transaction,
        });
        if (!rows.length) throw new StaffError(409, 'This upload expired. Please upload the photo again.');
        return imageDto(rows[0]);
      });
      committed = true;
      return image;
    } finally {
      await rm(file.path, { force: true }).catch(() => undefined);
      if (!committed) {
        // A lost commit acknowledgement must never delete files for a READY row.
        let removable = !reserved;
        if (reserved) {
          const deleted = await sequelize.query("DELETE FROM menu_item_images WHERE id=:id AND status='PROCESSING' RETURNING id", {
            replacements: { id }, type: QueryTypes.SELECT,
          }).catch(() => []);
          removable = deleted.length > 0;
        }
        if (removable) await storage.remove(id).catch(() => undefined);
      }
    }
  }
  async function cover(sessionId: string, itemId: string, id: string) {
    return staff.adminTransaction(sessionId, async (_actor, transaction) => {
      await menu.lockItem(itemId, transaction); await find(itemId, id, transaction);
      await sequelize.query('UPDATE menu_item_images SET is_cover=false WHERE item_id=:itemId AND is_cover', { replacements: { itemId }, transaction });
      await sequelize.query('UPDATE menu_item_images SET is_cover=true WHERE id=:id', { replacements: { id }, transaction });
      return all(itemId, transaction);
    });
  }
  async function reorder(sessionId: string, itemId: string, ids: string[]) {
    return staff.adminTransaction(sessionId, async (_actor, transaction) => {
      await menu.lockItem(itemId, transaction);
      const current = await all(itemId, transaction);
      if (current.length !== ids.length || new Set(ids).size !== ids.length || ids.some(id => !current.some(image => image.id === id))) {
        throw new StaffError(409, 'Photos changed. Reload them before changing the order.');
      }
      for (const [position, id] of ids.entries()) await sequelize.query('UPDATE menu_item_images SET sort_order=:position WHERE id=:id AND item_id=:itemId', {
        replacements: { position, id, itemId }, transaction,
      });
      return all(itemId, transaction);
    });
  }
  async function remove(sessionId: string, itemId: string, id: string) {
    const result = await staff.adminTransaction(sessionId, async (_actor, transaction) => {
      await menu.lockItem(itemId, transaction);
      const image = await find(itemId, id, transaction);
      await sequelize.query('INSERT INTO menu_image_cleanup(image_id) VALUES (:id) ON CONFLICT DO NOTHING', { replacements: { id }, transaction });
      await sequelize.query('DELETE FROM menu_item_images WHERE id=:id', { replacements: { id }, transaction });
      if (image.is_cover) await sequelize.query(`UPDATE menu_item_images SET is_cover=true WHERE id=(
        SELECT id FROM menu_item_images WHERE item_id=:itemId AND status='READY' ORDER BY sort_order,created_at,id LIMIT 1)`, { replacements: { itemId }, transaction });
      return all(itemId, transaction);
    });
    await drainCleanup().catch(() => logger.warn('Photo cleanup is pending; run media:cleanup to retry.'));
    return result;
  }
  async function cleanup() {
    const exists = await sequelize.query<{ table: string | null }>("SELECT to_regclass('menu_item_images')::text AS table", { type: QueryTypes.SELECT });
    if (!exists[0].table) return;
    await sequelize.transaction(async transaction => {
      const stale = await sequelize.query<{ id: string }>(`DELETE FROM menu_item_images
        WHERE status='PROCESSING' AND created_at < now() - interval '1 hour' RETURNING id`, { type: QueryTypes.SELECT, transaction });
      for (const image of stale) await sequelize.query('INSERT INTO menu_image_cleanup(image_id) VALUES (:id) ON CONFLICT DO NOTHING', { replacements: { id: image.id }, transaction });
    });
    await drainCleanup();
    const before = Date.now() - 24 * 60 * 60 * 1000;
    for (const folder of ['incoming', 'work', 'public', 'originals']) {
      for (const entry of await storage.oldFiles(folder, before)) {
        if (folder === 'incoming') { await rm(entry.path, { force: true }); continue; }
        if (!z.uuid().safeParse(entry.name).success) continue;
        const referenced = await sequelize.query('SELECT id FROM menu_item_images WHERE id=:id', { replacements: { id: entry.name }, type: QueryTypes.SELECT });
        if (!referenced.length) await storage.remove(entry.name);
      }
    }
  }
  return { all, find, upload, cover, reorder, remove, cleanup };
}
