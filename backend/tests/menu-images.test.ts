import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, readdir, readFile, writeFile, mkdir, access, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import sharp from 'sharp';
import { QueryTypes } from 'sequelize';
import { createApp } from '../src/app.ts';
import { createDatabase } from '../src/config/database.ts';
import { migrateStaffDatabase } from '../src/modules/staff/database/migrate.ts';
import { migrateMenuDatabase } from '../src/modules/menu/database/migrate.ts';
import { createStaffService } from '../src/modules/staff/services/staff.service.ts';
import { createImageService } from '../src/modules/menu/image.service.ts';
import { imageStorage } from '../src/modules/menu/image.storage.ts';

const execute = promisify(execFile);
const config = { sessionSeconds: 3600, setupSeconds: 3600, resetSeconds: 3600 };
const password = 'Restaurant-photo-test-123!';

test('Permanent dish photos against PostgreSQL and real image processing', { timeout: 120_000 }, async t => {
  const directory = await mkdtemp(join(tmpdir(), 'restaurant-photos-'));
  const bin = execFileSync('pg_config', ['--bindir'], { encoding: 'utf8' }).trim();
  const dataDirectory = join(directory, 'data');
  const uploadDirectory = join(directory, 'uploads');
  let started = false; let server; let database;
  try {
    await execute(join(bin, 'initdb'), ['-D', dataDirectory, '-U', 'photo_test', '--no-locale', '-A', 'trust']);
    await execute(join(bin, 'pg_ctl'), ['-D', dataDirectory, '-l', join(directory, 'postgres.log'), '-o', `-c listen_addresses='' -k ${directory}`, '-w', 'start']);
    started = true;
    database = createDatabase(`postgresql://photo_test@localhost/postgres?host=${directory}`);
    await migrateStaffDatabase(database); await migrateMenuDatabase(database);
    const { sequelize } = database;
    const staff = createStaffService(database, config);
    const admin = await staff.bootstrap({ email: 'photos@example.com', displayName: 'Photo Admin' });
    await staff.completeSetup(admin.access.token, password);
    const login = await staff.login('photos@example.com', password);
    const adminToken = login.token;
    const identity = await staff.authenticate(adminToken);
    const invited = await staff.createStaff(identity.sessionId, { email: 'manager@example.com', displayName: 'Manager', roles: ['MANAGER'] });
    await staff.completeSetup(invited.access.token, password);
    const managerToken = (await staff.login('manager@example.com', password)).token;
    const app = createApp(database, config, { menuUploadDir: uploadDirectory });
    server = app.listen(0, '127.0.0.1'); await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
    const storage = imageStorage(uploadDirectory);
    async function request(method, path, body?, token = adminToken) {
      const result = await fetch(`${base}${path}`, { method, headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      }, ...(body !== undefined ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}) });
      const text = await result.text();
      return { status: result.status, data: text ? JSON.parse(text) : null };
    }
    async function upload(item, buffer, type = 'image/jpeg', token = adminToken) {
      const form = new FormData(); form.append('image', new Blob([buffer], { type }), 'photo.jpg');
      return request('POST', `/api/admin/menu/items/${item}/images`, form, token);
    }
    const prefix = '/api/admin/menu/items/paneer-tikka/images';
    const small = await sharp({ create: { width: 96, height: 64, channels: 3, background: '#ce8349' } }).jpeg().toBuffer();
    const pixels = Buffer.alloc(2400 * 1600 * 3);
    for (let index = 0; index < pixels.length; index++) pixels[index] = (index * 31 + (index >>> 8) * 17) % 256;
    const original = await sharp(pixels, { raw: { width: 2400, height: 1600, channels: 3 } }).jpeg({ quality: 98 }).withExif({ IFD0: { Artist: 'Private original author' } }).toBuffer();
    let first; let second;

    await t.test('Migrations repeat without replacing sample items or images', async () => {
      await Promise.all([migrateMenuDatabase(database), migrateMenuDatabase(database)]);
      const [rows] = await sequelize.query('SELECT count(*)::int AS count FROM menu_items');
      assert.equal(rows[0].count, 20);
    });
    await t.test('Only admins can save dishes and upload or manage photos', async () => {
      assert.equal((await upload('paneer-tikka', small, 'image/jpeg', '')).status, 401);
      assert.equal((await upload('paneer-tikka', small, 'image/jpeg', managerToken)).status, 403);
      assert.equal((await request('GET', prefix, undefined, managerToken)).status, 403);
      assert.equal((await request('POST', '/api/admin/menu/items', {}, managerToken)).status, 403);
      assert.deepEqual(await readdir(storage.incoming), []);
    });
    await t.test('Save a new dish and draft category permanently; reject duplicates', async () => {
      const input = { id: 'photo-test-dish', name: 'Photo test dish', description: 'A saved dish', category: { id: 'photo-test-category', name: 'Photo specials' }, price: 12345, dietary: 'VEG', available: true };
      const result = await request('POST', '/api/admin/menu/items', input);
      assert.equal(result.status, 201); assert.equal(result.data.item.price, 12345);
      assert.equal((await request('POST', '/api/admin/menu/items', input)).status, 409);
      const { id: _, ...update } = input;
      const updated = await request('PUT', '/api/admin/menu/items/photo-test-dish', { ...update, name: 'Saved photo dish', price: 14000 });
      assert.equal(updated.status, 200); assert.equal(updated.data.item.name, 'Saved photo dish');
      const duplicate = await request('POST', '/api/admin/menu/items', { ...input, id: 'another-id', name: 'Saved photo dish' });
      assert.equal(duplicate.status, 409);
    });
    await t.test('Upload keeps the exact original and creates responsive variants without metadata', async () => {
      const result = await upload('paneer-tikka', original);
      assert.equal(result.status, 201, JSON.stringify(result.data)); first = result.data.image;
      assert.equal(first.isCover, true); assert.equal(first.originalBytes, original.length);
      assert.deepEqual(first.variants.map(variant => variant.width), [320, 800, 1600]);
      assert.ok(first.variants[0].webpBytes < original.length);
      const raw = await fetch(`${base}${first.originalUrl}`, { headers: { Authorization: `Bearer ${adminToken}` } });
      assert.equal(raw.status, 200); assert.ok(Buffer.from(await raw.arrayBuffer()).equals(original));
      assert.equal((await fetch(`${base}${first.originalUrl}`)).status, 401);
      assert.equal((await fetch(`${base}/api/media/menu/${first.id}/original`)).status, 404);
      const thumbnail = await fetch(`${base}${first.variants[0].webp}`);
      assert.equal(thumbnail.status, 200); assert.match(thumbnail.headers.get('cache-control'), /immutable/);
      const meta = await sharp(Buffer.from(await thumbnail.arrayBuffer())).metadata();
      assert.equal(meta.width, 320); assert.equal(meta.exif, undefined); assert.equal(meta.format, 'webp');
      const jpeg = await fetch(`${base}${first.variants[1].jpeg}`);
      assert.equal((await sharp(Buffer.from(await jpeg.arrayBuffer())).metadata()).format, 'jpeg');
      assert.ok(!JSON.stringify(result.data).includes(uploadDirectory));
      const items = await request('GET', '/api/admin/menu/items');
      assert.equal(items.data.items.find(item => item.id === 'paneer-tikka').images[0].id, first.id);
    });
    await t.test('Phone orientation is corrected and small images are never enlarged', async () => {
      const rotated = await sharp({ create: { width: 120, height: 80, channels: 3, background: '#76a15c' } }).jpeg().withMetadata({ orientation: 6 }).toBuffer();
      const result = await upload('paneer-tikka', rotated);
      assert.equal(result.status, 201, JSON.stringify(result.data)); second = result.data.image;
      assert.equal(second.isCover, false); assert.equal(second.width, 80); assert.equal(second.height, 120);
      assert.equal(second.variants.length, 1); assert.equal(second.variants[0].width, 80);
      const decoded = await fetch(`${base}${second.variants[0].webp}`);
      const meta = await sharp(Buffer.from(await decoded.arrayBuffer())).metadata();
      assert.equal(meta.width, 80); assert.equal(meta.height, 120); assert.equal(meta.orientation, undefined);
    });
    await t.test('Cover changes, ordering and concurrent cover requests keep one cover', async () => {
      assert.equal((await request('PATCH', `${prefix}/${second.id}/cover`)).status, 200);
      await Promise.all([request('PATCH', `${prefix}/${first.id}/cover`), request('PATCH', `${prefix}/${second.id}/cover`)]);
      const list = await request('GET', prefix); assert.equal(list.data.images.filter(image => image.isCover).length, 1);
      const ordered = await request('PATCH', `${prefix}/order`, { imageIds: [second.id, first.id] });
      assert.equal(ordered.status, 200); assert.deepEqual(ordered.data.images.map(image => image.id), [second.id, first.id]);
      assert.equal((await request('PATCH', `${prefix}/order`, { imageIds: [first.id] })).status, 409);
      assert.equal((await request('PATCH', `/api/admin/menu/items/tomato-soup/images/${first.id}/cover`)).status, 404);
    });
    await t.test('Reject unsupported, disguised, malformed, oversized and excessive-pixel images without leftovers', async () => {
      assert.equal((await upload('paneer-tikka', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/svg+xml')).status, 415);
      assert.equal((await upload('paneer-tikka', Buffer.from('not an image'), 'image/jpeg')).status, 415);
      assert.equal((await upload('paneer-tikka', small, 'image/png')).status, 415);
      const huge = Buffer.from(small);
      for (let index = 0; index < huge.length - 10; index++) {
        if (huge[index] === 255 && [192, 193, 194].includes(huge[index + 1])) { huge.writeUInt16BE(10000, index + 5); huge.writeUInt16BE(10000, index + 7); break; }
      }
      assert.equal((await upload('paneer-tikka', huge)).status, 415);
      assert.equal((await upload('paneer-tikka', Buffer.alloc(20 * 1024 * 1024 + 1))).status, 413);
      assert.deepEqual(await readdir(storage.incoming), []);
      const [pending] = await sequelize.query("SELECT id FROM menu_item_images WHERE status='PROCESSING'"); assert.equal(pending.length, 0);
    });
    await t.test('Photo limit holds for concurrent uploads and rejected requests are cleaned', async () => {
      for (let index = 0; index < 8; index++) assert.equal((await upload('tomato-soup', small)).status, 201);
      const concurrent = await Promise.all([upload('tomato-soup', small), upload('tomato-soup', small)]);
      assert.deepEqual(concurrent.map(result => result.status), [201, 201]);
      assert.equal((await upload('tomato-soup', small)).status, 409);
      const result = await request('GET', '/api/admin/menu/items/tomato-soup/images');
      assert.equal(result.data.images.length, 10); assert.equal(result.data.images.filter(image => image.isCover).length, 1);
      assert.deepEqual(await readdir(storage.incoming), []);
    });
    await t.test('Removing the cover promotes a remaining photo and deletes its files', async () => {
      await request('PATCH', `${prefix}/${second.id}/cover`);
      const result = await request('DELETE', `${prefix}/${second.id}`);
      assert.equal(result.status, 200); assert.equal(result.data.images.length, 1); assert.equal(result.data.images[0].isCover, true);
      await assert.rejects(access(storage.original(second.id)));
      await assert.rejects(access(storage.display(second.id, '320.webp')));
      assert.equal((await fetch(`${base}${second.variants[0].webp}`)).status, 404);
    });
    await t.test('A revoked session cannot finish an in-flight upload', async () => {
      const extra = await staff.login('photos@example.com', password);
      const current = await staff.authenticate(extra.token);
      let release; let signal;
      const waiting = new Promise<void>(resolve => { signal = resolve; });
      const resume = new Promise<void>(resolve => { release = resolve; });
      const isolated = imageStorage(uploadDirectory);
      const generate = isolated.generate;
      isolated.generate = async (...args) => { signal(); await resume; return generate(...args); };
      const service = createImageService(database, staff, isolated);
      const path = join(directory, 'in-flight.jpg'); await writeFile(path, small);
      const uploading = service.upload(current.sessionId, 'french-fries', { path, size: small.length, mimetype: 'image/jpeg' } as Express.Multer.File);
      await waiting; await staff.logout(current.sessionId); release();
      await assert.rejects(uploading, error => error.status === 401);
      const [rows] = await sequelize.query("SELECT id FROM menu_item_images WHERE item_id='french-fries'"); assert.equal(rows.length, 0);
      assert.deepEqual(await readdir(join(uploadDirectory, 'work')), []);
    });
    await t.test('Cleanup retries filesystem failures and releases interrupted processing slots', async () => {
      const failing = imageStorage(uploadDirectory);
      failing.remove = async () => { throw new Error('Simulated filesystem failure'); };
      const service = createImageService(database, staff, failing);
      await service.remove(identity.sessionId, 'paneer-tikka', first.id);
      const [jobs] = await sequelize.query('SELECT image_id FROM menu_image_cleanup'); assert.equal(jobs.length, 1);
      const stale = randomUUID();
      await sequelize.query(`INSERT INTO menu_item_images(id,item_id,status,original_mime,original_bytes,width,height,sort_order,created_at)
        VALUES (:id,'paneer-tikka','PROCESSING','image/jpeg',100,10,10,0,now()-interval '2 hours')`, { replacements: { id: stale } });
      await mkdir(join(uploadDirectory, 'originals', stale), { recursive: true });
      await writeFile(storage.original(stale), small);
      const old = join(storage.incoming, 'old-upload'); await writeFile(old, small);
      const age = new Date(Date.now() - 48 * 3600 * 1000); await utimes(old, age, age);
      await app.locals.cleanupMenuImages();
      await assert.rejects(access(storage.original(stale))); await assert.rejects(access(storage.original(first.id))); await assert.rejects(access(old));
      const [pending] = await sequelize.query("SELECT id FROM menu_item_images WHERE status='PROCESSING'"); assert.equal(pending.length, 0);
      const [remaining] = await sequelize.query('SELECT image_id FROM menu_image_cleanup'); assert.equal(remaining.length, 0);
    });
  } finally {
    if (server) { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); }
    await database?.sequelize.close();
    if (started) await execute(join(bin, 'pg_ctl'), ['-D', dataDirectory, '-m', 'immediate', '-w', 'stop']);
    await rm(directory, { recursive: true, force: true });
  }
});
