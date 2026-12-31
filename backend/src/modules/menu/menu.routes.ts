import { Router } from 'express';
import multer from 'multer';
import { rateLimit } from 'express-rate-limit';
import { QueryTypes } from 'sequelize';
import { z } from 'zod';
import type { StaffDatabase, StaffIdentity } from '../staff/staff.types.ts';
import { StaffError } from '../staff/staff.types.ts';
import type { StaffService } from '../staff/services/staff.service.ts';
import { authenticate, requireAdmin } from '../staff/middleware/authenticate.ts';
import { createMenuService, menuId, saveItemSchema } from './menu.service.ts';
import type { MenuItem } from './menu.service.ts';
import { imageStorage, MAX_PHOTO_BYTES } from './image.storage.ts';
import { createImageService } from './image.service.ts';

export function createMenuRouter(database: StaffDatabase, staffService: StaffService, uploadDirectory?: string) {
  const router = Router();
  const mediaRouter = Router();
  const storage = imageStorage(uploadDirectory);
  const images = createImageService(database, staffService, storage);
  const menu = createMenuService(database, staffService);
  const actor = (response: { locals: Record<string, unknown> }) => (response.locals.identity as StaffIdentity).sessionId;
  router.use(authenticate(staffService), requireAdmin);
  router.get('/items', async (_request, response) => {
    const items = await database.sequelize.query<MenuItem>(
      `SELECT i.id, i.name, i.description, i.category_id AS "categoryId",
        i.price_paise AS price, i.dietary, i.available, i.is_sample AS "isSample"
       FROM menu_items i JOIN menu_categories c ON c.id = i.category_id
       ORDER BY c.sort_order, i.sort_order, i.name, i.id`, { type: QueryTypes.SELECT },
    );
    const photos = await images.all();
    response.json({ items: items.map(item => ({ ...item, images: photos.filter(photo => photo.itemId === item.id) })) });
  });
  router.post('/items', async (request, response) => {
    const { id, ...input } = saveItemSchema.extend({ id: menuId }).parse(request.body);
    response.status(201).json(await menu.saveItem(actor(response), id, input, true));
  });
  router.put('/items/:id', async (request, response) => {
    response.json(await menu.saveItem(actor(response), menuId.parse(request.params.id), saveItemSchema.parse(request.body), false));
  });
  router.get('/categories', async (_request, response) => {
    const categories = await database.sequelize.query<{ id: string; name: string }>(
      'SELECT id, name FROM menu_categories ORDER BY sort_order, name, id', { type: QueryTypes.SELECT },
    );
    response.json({ categories });
  });
  router.get('/items/:id/images', async (request, response) => {
    const id = menuId.parse(request.params.id);
    const rows = await database.sequelize.query('SELECT id FROM menu_items WHERE id=:id', { replacements: { id }, type: QueryTypes.SELECT });
    if (!rows.length) throw new StaffError(404, 'Save this dish before adding photos.');
    response.json({ images: await images.all(id) });
  });
  const upload = multer({ dest: storage.incoming,
    limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0, parts: 2 },
    fileFilter: (_request, file, callback) => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) callback(new StaffError(415, 'Choose a JPEG, PNG, or WebP photo.'));
      else callback(null, true);
    },
  }).single('image');
  let active = 0;
  const uploadLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, message: { error: 'Too many photo uploads. Please try again later.' } });
  router.post('/items/:id/images', uploadLimit, async (request, response) => {
    const id = menuId.parse(request.params.id);
    if (active >= 2) throw new StaffError(503, 'Photo uploads are busy. Try again shortly.');
    active++;
    try {
      request.setTimeout(120_000, () => request.destroy());
      await new Promise<void>((resolve, reject) => {
        const aborted = () => reject(new StaffError(400, 'The upload was interrupted. Please try again.'));
        request.once('aborted', aborted);
        upload(request, response, error => { request.off('aborted', aborted); error ? reject(error) : resolve(); });
      });
      if (!request.file) throw new StaffError(400, 'Choose a photo to upload.');
      response.status(201).json({ image: await images.upload(actor(response), id, request.file) });
    } catch (error) {
      if (error instanceof multer.MulterError) {
        throw new StaffError(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400,
          error.code === 'LIMIT_FILE_SIZE' ? 'Each photo must be 20 MB or smaller.' : 'Upload one photo per request, using the image field.');
      }
      if (error instanceof Error && /multipart|end of form|part header/i.test(error.message)) throw new StaffError(400, 'The upload was incomplete. Please try again.');
      throw error;
    } finally { active--; request.setTimeout(0); }
  });
  router.patch('/items/:id/images/order', async (request, response) => {
    const input = z.object({ imageIds: z.array(z.uuid()).max(10) }).strict().parse(request.body);
    response.json({ images: await images.reorder(actor(response), menuId.parse(request.params.id), input.imageIds) });
  });
  router.patch('/items/:id/images/:imageId/cover', async (request, response) => {
    response.json({ images: await images.cover(actor(response), menuId.parse(request.params.id), z.uuid().parse(request.params.imageId)) });
  });
  router.delete('/items/:id/images/:imageId', async (request, response) => {
    response.json({ images: await images.remove(actor(response), menuId.parse(request.params.id), z.uuid().parse(request.params.imageId)) });
  });
  router.get('/items/:id/images/:imageId/original', async (request, response, next) => {
    const image = await images.find(menuId.parse(request.params.id), z.uuid().parse(request.params.imageId));
    const extension = image.original_mime === 'image/jpeg' ? 'jpg' : image.original_mime.split('/')[1];
    response.type(image.original_mime);
    response.download(storage.original(image.id), `dish-original.${extension}`, { headers: { 'Cache-Control': 'private, no-store' } }, error => { if (error) next(error); });
  });
  mediaRouter.get('/:imageId/:file', async (request, response, next) => {
    const id = z.uuid().safeParse(request.params.imageId);
    if (!id.success || !/^(320|800|1600)\.(webp|jpg)$/.test(request.params.file)) throw new StaffError(404, 'Photo was not found.');
    const rows = await database.sequelize.query('SELECT id FROM menu_item_images WHERE id=:id AND status=\'READY\'', { replacements: { id: id.data }, type: QueryTypes.SELECT });
    if (!rows.length) throw new StaffError(404, 'Photo was not found.');
    response.sendFile(storage.display(id.data, request.params.file), { headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } }, error => {
      if (error) next(new StaffError(404, 'Photo was not found.'));
    });
  });
  return { router, mediaRouter, cleanup: images.cleanup };
}
