import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { test } from 'node:test';
import { once } from 'node:events';
import { createApp } from '../src/app.ts';
import { createDatabase } from '../src/config/database.ts';
import { migrateStaffDatabase } from '../src/modules/staff/database/migrate.ts';
import { migrateMenuCategories, migrateMenuDatabase } from '../src/modules/menu/database/migrate.ts';
import { createStaffService } from '../src/modules/staff/services/staff.service.ts';
import { hashToken } from '../src/modules/staff/utilities/credentials.ts';

const execute = promisify(execFile);
const password = 'Restaurant-staff-123!';
const changedPassword = 'Restaurant-new-456!';
const config = { sessionSeconds: 3600, setupSeconds: 3600, resetSeconds: 3600 };

test('Staff APIs against an isolated PostgreSQL database', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'restaurant-staff-'));
  const bin = execFileSync('pg_config', ['--bindir'], { encoding: 'utf8' }).trim();
  const dataDirectory = join(directory, 'data');
  let started = false;
  let server;
  let database;
  try {
    await execute(join(bin, 'initdb'), ['-D', dataDirectory, '-U', 'staff_test', '--no-locale', '-A', 'trust']);
    await execute(join(bin, 'pg_ctl'), ['-D', dataDirectory, '-l', join(directory, 'postgres.log'), '-o', `-c listen_addresses='' -k ${directory}`, '-w', 'start']);
    started = true;
    const databaseUrl = `postgresql://staff_test@localhost/postgres?host=${directory}`;
    database = createDatabase(databaseUrl);
    const { sequelize, models } = database;
    const service = createStaffService(database, config);
    await migrateStaffDatabase(database);
    await migrateMenuDatabase(database);
    server = createApp(database, config, { menuUploadDir: join(directory, 'uploads') }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    async function request(method, path, body?, token?) {
      const response = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
        ...(body !== undefined && { body: typeof body === 'string' ? body : JSON.stringify(body) }),
      });
      const text = await response.text();
      return { status: response.status, data: text ? JSON.parse(text) : null, headers: response.headers };
    }

    let bootstrap;
    let adminToken;
    let secondAdminToken;
    let secondAdminId;
    let staffId;
    let staffToken;
    let setupToken;

    await t.test('Migration is repeatable and database checks reject invalid direct writes', async () => {
      await Promise.all([migrateMenuCategories(database), migrateMenuCategories(database)]);
      const [categories] = await sequelize.query('SELECT id, name FROM menu_categories');
      assert.equal(categories.length, 10);
      await Promise.all([migrateMenuDatabase(database), migrateMenuDatabase(database)]);
      const [menuItems] = await sequelize.query('SELECT id FROM menu_items');
      assert.equal(menuItems.length, 20);
      await Promise.all([migrateStaffDatabase(database), migrateStaffDatabase(database)]);
      assert.equal(await models.Role.count(), 3);
      assert.equal(await models.Permission.count(), 23);
      await assert.rejects(sequelize.query("INSERT INTO staff_setup_state(id) VALUES (2)"));
      await assert.rejects(sequelize.query("INSERT INTO staff_accounts(email, display_name, status) VALUES ('UPPER@example.com', 'Invalid', 'INVITED')"));
      await assert.rejects(sequelize.query("INSERT INTO staff_accounts(email, display_name, status) VALUES ('active@example.com', 'Invalid', 'ACTIVE')"));
    });

    await t.test('Concurrent bootstrap creates exactly one initial admin', async () => {
      const results = await Promise.allSettled([
        service.bootstrap({ email: 'admin@example.com', displayName: 'Admin' }),
        service.bootstrap({ email: 'admin@example.com', displayName: 'Admin' }),
      ]);
      assert.equal(results.filter((result) => result.status === 'fulfilled').length, 1);
      bootstrap = results.find((result) => result.status === 'fulfilled').value;
      assert.equal(bootstrap.staff.roles[0], 'ADMIN');
      assert.equal(await models.StaffAccount.count(), 1);
      const reissued = await service.reissueBootstrap();
      assert.equal((await request('POST', '/api/auth/complete-setup', { token: bootstrap.access.token, password })).status, 400);
      bootstrap = reissued;
    });

    await t.test('Setup consumes token once, activates admin, and stores only hashes', async () => {
      const results = await Promise.all([
        request('POST', '/api/auth/complete-setup', { token: bootstrap.access.token, password }),
        request('POST', '/api/auth/complete-setup', { token: bootstrap.access.token, password }),
      ]);
      assert.deepEqual(results.map((result) => result.status).sort(), [200, 400]);
      const stored = await models.StaffAccount.findByPk(bootstrap.staff.id);
      assert.match(stored.passwordHash, /^\$argon2id\$/);
      assert.notEqual(stored.passwordHash, password);
      assert.ok(!JSON.stringify(results).includes('passwordHash'));
      await assert.rejects(service.reissueBootstrap());
    });

    await t.test('Login normalizes email and protects admin routes', async () => {
      assert.equal((await request('GET', '/api/admin/staff')).status, 401);
      assert.equal((await request('POST', '/api/auth/login', { email: 'admin@example.com', password: 'wrong' })).status, 401);
      const login = await request('POST', '/api/auth/login', { email: ' ADMIN@example.com ', password });
      assert.equal(login.status, 200);
      adminToken = login.data.token;
      assert.equal((await request('GET', '/api/admin/menu/categories')).status, 401);
      const menuCategories = await request('GET', '/api/admin/menu/categories', undefined, adminToken);
      assert.equal(menuCategories.status, 200);
      assert.equal(menuCategories.data.categories.length, 10);
      assert.equal(menuCategories.data.categories[0].name, 'Starters');
      const menuItems = await request('GET', '/api/admin/menu/items', undefined, adminToken);
      assert.equal(menuItems.status, 200);
      assert.equal(menuItems.data.items.length, 20);
      assert.equal(menuItems.data.items[0].price, 22000);
      assert.equal(menuItems.data.items[0].isSample, true);
      assert.equal((await request('GET', '/api/admin/menu/items')).status, 401);
      assert.equal(login.data.staff.status, 'ACTIVE');
      assert.equal(login.headers.get('cache-control'), 'no-store');
      assert.ok(login.headers.get('x-correlation-id'));
      const session = await models.StaffSession.findOne({ where: { tokenHash: hashToken(adminToken) } });
      assert.ok(session);
      assert.notEqual(session.tokenHash.toString(), adminToken);
      assert.equal((await request('GET', '/health')).status, 200);
      assert.equal((await request('GET', '/')).data.message, 'Restaurant QR Ordering API');
    });

    await t.test('Invitations, duplicate emails, pagination, validation, and own profile', async () => {
      const created = await request('POST', '/api/admin/staff', {
        email: 'manager@example.com', displayName: 'Manager', roles: ['MANAGER', 'KITCHEN'],
      }, adminToken);
      assert.equal(created.status, 201);
      staffId = created.data.staff.id;
      setupToken = created.data.access.token;
      assert.deepEqual(created.data.staff.roles, ['KITCHEN', 'MANAGER']);
      assert.equal((await request('POST', '/api/admin/staff', {
        email: 'MANAGER@example.com', displayName: 'Duplicate', roles: ['MANAGER'],
      }, adminToken)).status, 409);
      assert.equal((await request('PATCH', `/api/admin/staff/${staffId}`, { status: 'ACTIVE' }, adminToken)).status, 409);
      const list = await request('GET', '/api/admin/staff?limit=1&status=INVITED&search=manager', undefined, adminToken);
      assert.equal(list.data.total, 1);
      assert.equal(list.data.items[0].id, staffId);
      assert.equal((await request('GET', '/api/admin/staff?limit=-1', undefined, adminToken)).status, 400);
      assert.equal((await request('GET', '/api/admin/staff/invalid', undefined, adminToken)).status, 400);
      assert.equal((await request('PATCH', `/api/admin/staff/${staffId}`, {}, adminToken)).status, 400);
      assert.equal((await request('POST', '/api/auth/complete-setup', { token: setupToken, password: 'short' })).status, 400);
      assert.equal((await request('POST', '/api/auth/complete-setup', { token: setupToken, password })).status, 200);
      const login = await request('POST', '/api/auth/login', { email: 'manager@example.com', password });
      staffToken = login.data.token;
      assert.equal((await request('GET', '/api/admin/menu/categories', undefined, staffToken)).status, 403);
      assert.equal((await request('GET', '/api/admin/menu/items', undefined, staffToken)).status, 403);
      assert.equal((await request('GET', '/api/admin/staff', undefined, staffToken)).status, 403);
      assert.equal((await request('PATCH', '/api/auth/me', { displayName: 'Updated Manager' }, staffToken)).status, 200);
      assert.equal((await request('GET', '/api/auth/me', undefined, staffToken)).data.staff.displayName, 'Updated Manager');
      assert.equal((await request('PATCH', '/api/auth/me', { displayName: 'Invalid', roles: ['ADMIN'] }, staffToken)).status, 400);
      assert.equal((await request('POST', '/api/auth/login', '{ invalid')).status, 400);
    });

    await t.test('Invitations can be disabled and restored before setup', async () => {
      const invited = await request('POST', '/api/admin/staff', {
        email: 'restored-invitation@example.com', displayName: 'Restored Staff', roles: ['KITCHEN'],
      }, adminToken);
      const id = invited.data.staff.id;
      assert.equal((await request('PATCH', `/api/admin/staff/${id}`, { status: 'DISABLED' }, adminToken)).status, 200);
      assert.equal((await request('POST', '/api/auth/complete-setup', { token: invited.data.access.token, password })).status, 400);
      assert.equal((await request('PATCH', `/api/admin/staff/${id}`, { status: 'INVITED' }, adminToken)).status, 200);
      const restored = await request('POST', `/api/admin/staff/${id}/reset-access`, {}, adminToken);
      assert.equal(restored.data.access.purpose, 'SETUP');
      assert.equal((await request('POST', '/api/auth/complete-setup', { token: restored.data.access.token, password })).status, 200);
      assert.equal((await request('PATCH', `/api/admin/staff/${id}`, { status: 'INVITED' }, adminToken)).status, 409);
    });

    await t.test('Permission changes apply on next request and reserve admin grants', async () => {
      const roles = await request('GET', '/api/admin/roles', undefined, adminToken);
      assert.equal(roles.data.roles.length, 3);
      assert.equal((await request('PATCH', '/api/admin/roles/ADMIN/permissions', { permissions: [] }, adminToken)).status, 403);
      assert.equal((await request('PATCH', '/api/admin/roles/MANAGER/permissions', { permissions: ['staff.create'] }, adminToken)).status, 400);
      assert.equal((await request('PATCH', '/api/admin/roles/MANAGER/permissions', { permissions: ['made.up'] }, adminToken)).status, 400);
      assert.equal((await request('PATCH', '/api/admin/roles/MANAGER/permissions', { permissions: ['orders.read'] }, adminToken)).status, 200);
      let me = await request('GET', '/api/auth/me', undefined, staffToken);
      assert.ok(me.data.staff.permissions.includes('orders.read'));
      assert.ok(me.data.staff.permissions.includes('kitchen.read'));
      assert.ok(!me.data.staff.permissions.includes('orders.accept'));
      await request('PATCH', `/api/admin/staff/${staffId}`, { roles: ['MANAGER'] }, adminToken);
      me = await request('GET', '/api/auth/me', undefined, staffToken);
      assert.deepEqual(me.data.staff.permissions, ['orders.read']);
      await migrateStaffDatabase(database);
      assert.deepEqual((await request('GET', '/api/auth/me', undefined, staffToken)).data.staff.permissions, ['orders.read']);
    });

    await t.test('Reset replaces old tokens, revokes sessions, and preserves active status', async () => {
      const first = await request('POST', `/api/admin/staff/${staffId}/reset-access`, {}, adminToken);
      assert.equal(first.status, 200);
      assert.equal(first.data.access.purpose, 'PASSWORD_RESET');
      assert.equal((await request('GET', '/api/auth/me', undefined, staffToken)).status, 401);
      const second = await request('POST', `/api/admin/staff/${staffId}/reset-access`, {}, adminToken);
      assert.equal((await request('POST', '/api/auth/complete-setup', { token: first.data.access.token, password })).status, 400);
      assert.equal((await request('POST', '/api/auth/complete-setup', { token: second.data.access.token, password: changedPassword })).data.staff.status, 'ACTIVE');
      assert.equal((await request('POST', '/api/auth/login', { email: 'manager@example.com', password })).status, 401);
      staffToken = (await request('POST', '/api/auth/login', { email: 'manager@example.com', password: changedPassword })).data.token;
      assert.ok(staffToken);
    });

    await t.test('Password changes revoke all sessions and require the current password', async () => {
      const other = (await request('POST', '/api/auth/login', { email: 'manager@example.com', password: changedPassword })).data.token;
      assert.equal((await request('POST', '/api/auth/change-password', { currentPassword: 'wrong', newPassword: password }, staffToken)).status, 400);
      assert.equal((await request('POST', '/api/auth/change-password', { currentPassword: changedPassword, newPassword: password }, staffToken)).status, 204);
      assert.equal((await request('GET', '/api/auth/me', undefined, other)).status, 401);
      assert.equal((await request('GET', '/api/auth/me', undefined, staffToken)).status, 401);
      staffToken = (await request('POST', '/api/auth/login', { email: 'manager@example.com', password })).data.token;
    });

    await t.test('Disabled accounts reject login, sessions, and outstanding reset tokens', async () => {
      const reset = await request('POST', `/api/admin/staff/${staffId}/reset-access`, {}, adminToken);
      await request('PATCH', `/api/admin/staff/${staffId}`, { status: 'DISABLED' }, adminToken);
      assert.equal((await request('POST', '/api/auth/login', { email: 'manager@example.com', password })).status, 401);
      assert.equal((await request('GET', '/api/auth/me', undefined, staffToken)).status, 401);
      assert.equal((await request('POST', '/api/auth/complete-setup', { token: reset.data.access.token, password })).status, 400);
      assert.equal((await request('POST', `/api/admin/staff/${staffId}/reset-access`, {}, adminToken)).status, 409);
      assert.equal((await request('PATCH', `/api/admin/staff/${staffId}`, { status: 'ACTIVE' }, adminToken)).status, 200);
      assert.equal((await request('GET', '/api/auth/me', undefined, staffToken)).status, 401);
    });

    await t.test('Expiry is enforced for sessions and setup tokens', async () => {
      const login = await request('POST', '/api/auth/login', { email: 'manager@example.com', password });
      await sequelize.query("UPDATE staff_sessions SET created_at = now() - interval '2 hours', expires_at = now() - interval '1 hour' WHERE token_hash = $hash", { bind: { hash: hashToken(login.data.token) } });
      assert.equal((await request('GET', '/api/auth/me', undefined, login.data.token)).status, 401);
      const reset = await request('POST', `/api/admin/staff/${staffId}/reset-access`, {}, adminToken);
      await sequelize.query("UPDATE staff_access_tokens SET created_at = now() - interval '2 hours', expires_at = now() - interval '1 hour' WHERE token_hash = $hash", { bind: { hash: hashToken(reset.data.access.token) } });
      assert.equal((await request('POST', '/api/auth/complete-setup', { token: reset.data.access.token, password })).status, 400);
      assert.equal((await request('POST', `/api/admin/staff/${staffId}/reset-access`, {}, adminToken)).status, 200);
    });

    await t.test('Last-admin changes roll back and concurrent removals preserve an active admin', async () => {
      assert.equal((await request('PATCH', `/api/admin/staff/${bootstrap.staff.id}`, { status: 'DISABLED' }, adminToken)).status, 409);
      assert.equal((await request('PATCH', `/api/admin/staff/${bootstrap.staff.id}`, { roles: ['MANAGER'] }, adminToken)).status, 409);
      const invited = await request('POST', '/api/admin/staff', { email: 'second-admin@example.com', displayName: 'Second admin', roles: ['ADMIN'] }, adminToken);
      secondAdminId = invited.data.staff.id;
      await request('POST', '/api/auth/complete-setup', { token: invited.data.access.token, password });
      secondAdminToken = (await request('POST', '/api/auth/login', { email: 'second-admin@example.com', password })).data.token;
      const removals = await Promise.all([
        request('PATCH', `/api/admin/staff/${bootstrap.staff.id}`, { status: 'DISABLED' }, adminToken),
        request('PATCH', `/api/admin/staff/${secondAdminId}`, { status: 'DISABLED' }, secondAdminToken),
      ]);
      assert.deepEqual(removals.map((result) => result.status).sort(), [200, 409]);
      const [rows] = await sequelize.query("SELECT count(*)::integer AS count FROM staff_accounts a JOIN staff_roles r ON a.id = r.staff_id WHERE a.status = 'ACTIVE' AND r.role_code = 'ADMIN'");
      assert.equal(rows[0].count, 1);
      const remainingIndex = removals.findIndex((result) => result.status === 409);
      const token = remainingIndex === 0 ? adminToken : secondAdminToken;
      assert.equal((await request('POST', '/api/auth/logout', {}, token)).status, 204);
      assert.equal((await request('GET', '/api/auth/me', undefined, token)).status, 401);
    });

    await t.test('Postman collection runs through the staff lifecycle', { skip: process.env.RUN_POSTMAN !== '1' }, async () => {
      // Use a fresh database so the bootstrap request and collection can run in order.
      await execute(join(bin, 'createdb'), ['-h', directory, '-U', 'staff_test', 'postman']);
      const postmanDatabase = createDatabase(`postgresql://staff_test@localhost/postman?host=${directory}`);
      let postmanServer;
      try {
        await migrateStaffDatabase(postmanDatabase);
        const postmanBootstrap = await createStaffService(postmanDatabase, config).bootstrap({ email: 'admin@example.com', displayName: 'Postman Admin' });
        postmanServer = createApp(postmanDatabase, config).listen(0, '127.0.0.1');
        await once(postmanServer, 'listening');
        const result = await execute('npx', [
          '--yes', '--package=newman', '--', 'newman', 'run', 'postman/Staff.postman_collection.json',
          '-e', 'postman/Local.postman_environment.json',
          '--env-var', `baseUrl=http://127.0.0.1:${postmanServer.address().port}`,
          '--env-var', `adminSetupToken=${postmanBootstrap.access.token}`,
          '--env-var', `adminPassword=${password}`, '--bail',
        ], { maxBuffer: 2_000_000 });
        console.info(result.stdout);
      } finally {
        if (postmanServer) await new Promise((resolve) => postmanServer.close(resolve));
        await postmanDatabase.sequelize.close();
      }
    });

    await t.test('Public authentication endpoints apply rate limits', async () => {
      let result;
      for (let attempt = 0; attempt < 35; attempt++) {
        result = await request('POST', '/api/auth/login', {});
        if (result.status === 429) break;
      }
      assert.equal(result.status, 429);
    });
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    await database?.sequelize.close();
    if (started) await execute(join(bin, 'pg_ctl'), ['-D', dataDirectory, '-m', 'fast', '-w', 'stop']);
    await rm(directory, { recursive: true, force: true });
  }
});
