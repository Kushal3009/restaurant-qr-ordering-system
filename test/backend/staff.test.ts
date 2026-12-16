import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, describe, it, expect } from 'vitest';
import { createApp } from '../../backend/src/app.js';
import { env } from '../../backend/src/config/env.js';
import { closeDatabase, migrate, query } from '../../backend/src/lib/database.js';
import {
  createUser,
  temporaryPassword,
  type Role,
} from '../../backend/src/modules/staff/staff.service.js';

const app = createApp();
const origin = env.APP_ORIGIN,
  base = '/api/v1',
  auth = '/staff/auth',
  ops = '/staff/operations';
const api = () => request.agent(app);
type Agent = ReturnType<typeof api>;
const password = temporaryPassword(),
  prefix = randomUUID();
const address = (name: string) => name + prefix + '@example.test';
async function csrf(a: Agent) {
  return (await a.get(base + auth + '/csrf').expect(200)).body.data.csrf as string;
}
async function post(a: Agent, path: string, data: object = {}, status = 200, patch = false) {
  const key = await csrf(a);
  const r = await (patch ? a.patch(base + path) : a.post(base + path))
    .set('Origin', origin)
    .set('X-CSRF-Token', key)
    .send(data);
  expect(r.status, JSON.stringify(r.body.error)).toBe(status);
  return r.body.data;
}
async function login(name: string) {
  const a = api();
  await post(a, auth + '/login', { email: address(name), password });
  return a;
}
const get = async (a: Agent, path: string) => (await a.get(base + path).expect(200)).body.data;
let manager: Agent, admin: Agent, kitchen: Agent;
const account = async (name: string, roles: Role[], mustChange = false) =>
  createUser({ name, email: address(name), roles }, password, null, mustChange);
const dish = { name: 'Paneer ' + prefix, price: 12995, category: 'Starter', available: true };
let dishId: number, table: number;
const order = (revision = 1) => ({
  operationId: randomUUID(),
  table,
  request: 'Less spicy',
  items: [{ dishId, revision, quantity: 2, note: 'Sauce aside' }],
});
const decide = (id: number) => ops + '/orders/' + id + '/decision';
const accept = { decision: 'ACCEPTED' };
const reject = { decision: 'REJECTED', reason: 'Sold out' };
const prepare = (id: number) => ops + '/items/' + id + '/prepare';
const serving = (id: number) => ops + '/items/' + id + '/serve';
beforeAll(async () => {
  if (env.NODE_ENV !== 'test' || !env.TEST_DATABASE_URL)
    throw new Error('Set TEST_DATABASE_URL for the dedicated test database.');
  await migrate();
  await migrate();
  await account('manager', ['MANAGER']);
  await account('admin', ['ADMIN']);
  await account('kitchen', ['KITCHEN']);
  manager = await login('manager');
  admin = await login('admin');
  kitchen = await login('kitchen');
  dishId = (await post(admin, ops + '/dishes', dish)).id;
  table = (
    await query<{ n: number }>(
      "SELECT n FROM generate_series(1,999) n WHERE NOT EXISTS (SELECT FROM visits WHERE table_no=n AND state IN ('OPEN','BILLED')) LIMIT 1",
    )
  )[0]!.n;
}, 20000);
afterAll(closeDatabase);
describe('staff sessions', () => {
  it('is ready after repeated migrations and does not expose private data publicly', async () => {
    await request(app)
      .get(base + '/health/ready')
      .expect(200);
    expect(Object.keys((await request(app).get(base + '/public/restaurant')).body.data).sort()).toEqual([
      'currency',
      'name',
      'timezone',
    ]);
    await request(app)
      .get(base + ops + '/board')
      .expect(401);
  });
  it('checks CSRF, origin and credentials', async () => {
    const a = api();
    await a
      .post(base + auth + '/login')
      .set('Origin', origin)
      .send({})
      .expect(403);
    await a
      .post(base + auth + '/login')
      .set('Origin', 'http://example.test')
      .set('X-CSRF-Token', await csrf(a))
      .send({})
      .expect(403);
    await post(a, auth + '/login', { email: address('manager'), password: 'wrong' }, 401);
    await a
      .post(base + auth + '/logout')
      .set('Origin', origin)
      .expect(403);
  });
  it('isolates roles including direct API requests', async () => {
    await kitchen.get(base + ops + '/board').expect(403);
    await kitchen.get(base + '/admin/staff').expect(403);
    await manager.get(base + '/admin/restaurant').expect(403);
    await admin.get(base + '/admin/restaurant').expect(200);
    await admin.get(base + ops + '/kitchen').expect(403);
    await post(kitchen, ops + '/dishes', dish, 403);
    await post(kitchen, ops + '/visits/1/payment', { method: 'CASH' }, 403);
    await post(manager, prepare(1), { status: 'PREPARING' }, 403);
    await post(manager, '/admin/staff', {}, 403);
  });
  it('supports multi-role access, removes disabled sessions and rejects disabled logins', async () => {
    const id = await account('both', ['MANAGER', 'KITCHEN']);
    const a = await login('both');
    await a.get(base + ops + '/board').expect(200);
    await a.get(base + ops + '/kitchen').expect(200);
    await post(admin, '/admin/staff/' + id, { active: false }, 200, true);
    await a.get(base + auth + '/me').expect(401);
    await post(api(), auth + '/login', { email: address('both'), password }, 401);
  });
  it('forces password changes and revokes all previous sessions', async () => {
    await account('new', ['MANAGER'], true);
    const a = await login('new'),
      b = await login('new');
    await a.get(base + ops + '/board').expect(403);
    const next = temporaryPassword();
    await post(a, auth + '/change-password', { currentPassword: password, newPassword: next });
    await b.get(base + auth + '/me').expect(401);
    await post(api(), auth + '/login', { email: address('new'), password }, 401);
    await post(a, auth + '/login', { email: address('new'), password: next });
    await a.get(base + ops + '/board').expect(200);
    await post(a, auth + '/logout');
    await a.get(base + auth + '/me').expect(401);
  });
  it('expires inactive sessions without polling keeping them alive', async () => {
    const id = await account('idle', ['ADMIN']);
    const a = await login('idle');
    await query("UPDATE staff_sessions SET last_seen=now()-interval '24 hours' WHERE user_id=$1", [id]);
    await a.get(base + ops + '/board').expect(401);
  });
});
describe('order and bill transitions', () => {
  it('prevents unauthorized, premature or duplicate decisions and exposes requests without financial data', async () => {
    const payload = order();
    const { id } = await post(manager, ops + '/orders', payload);
    expect((await post(manager, ops + '/orders', payload)).id).toBe(id);
    const k = (await get(kitchen, ops + '/kitchen')).orders.find((o: { id: number }) => o.id === id);
    expect(k.request).toBe('Less spicy');
    expect(k.items[0].note).toBe('Sauce aside');
    expect(k.items[0]).not.toHaveProperty('price');
    expect(k).not.toHaveProperty('amount');
    await post(kitchen, decide(id), accept, 403);
    await post(kitchen, prepare(k.items[0].id), { status: 'PREPARING' }, 409);
    await post(admin, decide(id), { decision: 'REJECTED' }, 400);
    const race = await Promise.all(
      [admin, manager].map(async (a) =>
        a
          .post(base + decide(id))
          .set('Origin', origin)
          .set('X-CSRF-Token', await csrf(a))
          .send(accept),
      ),
    );
    expect(race.map((r) => r.status).sort()).toEqual([200, 409]);
    await post(admin, decide(id), reject, 409);
  });
  it('rechecks availability, rejects stale prices and excludes rejected orders', async () => {
    const { id } = await post(admin, ops + '/orders', order());
    const endpoint = ops + '/dishes/' + dishId;
    await post(manager, endpoint, { ...dish, revision: 1, available: false }, 200, true);
    await post(manager, decide(id), accept, 409);
    await post(admin, ops + '/orders', order(2), 409);
    await post(manager, decide(id), reject);
    const k = (await get(kitchen, ops + '/kitchen')).orders.find((o: { id: number }) => o.id === id);
    expect(k.items[0].status).toBe('CANCELLED');
    await post(kitchen, prepare(k.items[0].id), { status: 'PREPARING' }, 409);
    await post(admin, endpoint, { ...dish, revision: 2, price: 10000 }, 200, true);
    await post(manager, endpoint, { ...dish, revision: 2 }, 409, true);
    await post(admin, ops + '/orders', order(), 409);
  });
  it('enforces item steps and settles a multi-round visit once at original prices', async () => {
    const { id } = await post(manager, ops + '/orders', order(3));
    const orders = (await get(admin, ops + '/board')).orders.filter(
      (o: { table: number; state: string }) => o.table === table && o.state === 'OPEN',
    );
    const url = ops + '/visits/' + orders[0].visitId;
    await post(admin, url + '/bill', { expectedAmount: 45990 }, 409);
    await post(admin, decide(id), accept);
    await post(manager, url + '/payment', { method: 'CASH' }, 409);
    for (const o of orders.filter((o: { decision: string }) => o.decision !== 'REJECTED')) {
      const item = o.items[0].id;
      await post(kitchen, prepare(item), { status: 'READY' }, 409);
      await post(kitchen, prepare(item), { status: 'PREPARING' });
      await post(manager, serving(item), {}, 409);
      await post(kitchen, prepare(item), { status: 'READY' });
      await post(kitchen, serving(item), {}, 403);
      await post(manager, serving(item));
    }
    await post(admin, url + '/bill', { expectedAmount: 100 }, 409);
    await post(admin, url + '/bill', { expectedAmount: 45990 });
    await post(manager, ops + '/orders', order(3), 409);
    const billed = (await get(manager, ops + '/board')).orders.find((o: { id: number }) => o.id === id);
    expect(billed.amount).toBe(45990);
    await post(admin, url + '/payment', { method: 'ONLINE' }, 400);
    await post(manager, url + '/payment', { method: 'UPI' });
    await post(admin, url + '/payment', { method: 'CASH' }, 409);
    const next = await post(manager, ops + '/orders', order(3));
    await post(admin, decide(next.id), reject);
  });
});
