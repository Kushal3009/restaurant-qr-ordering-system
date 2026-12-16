import { Sequelize, QueryTypes, type Transaction } from 'sequelize';
import { env } from '../config/env.js';
import { migrations } from '../db/schema.js';
import { AppError } from './app-error.js';

let pool: Sequelize | undefined;
const testing = env.NODE_ENV === 'test';
const expectedDb = testing ? 'restaurant_ordering_test' : 'restaurant_ordering';
const expectedUser = testing ? 'restaurant_app_test' : 'restaurant_app';
export function database() {
  if (pool) return pool;
  const url = testing ? env.TEST_DATABASE_URL : env.DATABASE_URL;
  if (!url) throw new AppError(503, 'NO_DATABASE', 'Restaurant database is not configured.');
  const target = new URL(url);
  if (
    !['postgresql:', 'postgres:'].includes(target.protocol) ||
    target.pathname !== '/' + expectedDb ||
    target.username !== expectedUser ||
    target.search ||
    !['localhost', '127.0.0.1'].includes(target.hostname)
  )
    throw new Error('Incorrect database target. Check local environment settings.');
  pool = new Sequelize(url, {
    dialect: 'postgres',
    logging: false,
    pool: { max: 8, acquire: 4000, idle: 10000 },
    dialectOptions: { connectionTimeoutMillis: 2500, statement_timeout: 6000, lock_timeout: 3500 },
    hooks: {
      afterConnect: async (connection) => {
        const client = connection as {
          query: (s: string) => Promise<{ rows: { name: string; user: string; restricted: boolean }[] }>;
        };
        const {
          rows: [info],
        } = await client.query(
          'SELECT current_database() AS name,current_user AS user, NOT (rolsuper OR rolcreatedb OR rolcreaterole) AS restricted FROM pg_roles WHERE rolname=current_user',
        );
        if (!info || info.name !== expectedDb || info.user !== expectedUser || !info.restricted)
          throw new Error('Database name or role is unsafe.');
      },
    },
  });
  return pool;
}

export type Tx = Transaction;
export function query<T extends object = Record<string, unknown>>(
  sql: string,
  bind: unknown[] = [],
  transaction?: Tx,
) {
  return database().query<T>(sql, { bind, transaction, type: QueryTypes.SELECT });
}
export async function audit(tx: Tx, actor: number | null, action: string, target: number | null) {
  await query(
    'INSERT INTO audit_logs(actor,action,target_id) VALUES ($1,$2,$3)',
    [actor, action, target],
    tx,
  );
}
export async function migrate() {
  await database().transaction(async (tx) => {
    await query('SELECT pg_advisory_xact_lock(711005)', [], tx);
    await query(
      'CREATE TABLE IF NOT EXISTS schema_versions(version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
      [],
      tx,
    );
    const done = await query<{ version: number }>(
      'SELECT version FROM schema_versions ORDER BY version',
      [],
      tx,
    );
    if (done.some((v, i) => v.version !== i + 1) || done.length > migrations.length)
      throw new Error('Unknown database version');
    for (const [i, sql] of migrations.entries()) {
      if (i < done.length) continue;
      await database().query(sql, { transaction: tx });
      await query('INSERT INTO schema_versions(version) VALUES($1)', [i + 1], tx);
    }
  });
}
export async function checkDatabaseConnection() {
  const [v] = await query<{ version: number }>(
    `SELECT (SELECT max(version) FROM schema_versions) AS version FROM restaurants WHERE id=1`,
  );
  if (v?.version !== migrations.length) throw new Error('Migrations pending');
  const [settings] = await query<{ count: number }>(
    'SELECT count(*)::int AS count FROM staff_feature_settings',
  );
  if (settings?.count !== 3) throw new Error('Role settings missing');
  await query(`SELECT s.token_hash,u.version,r.role,sr.name,d.revision,v.state,o.decision,i.status,b.amount,a.action
 FROM staff_sessions s,staff_users u,staff_user_roles r,staff_roles sr,dishes d,visits v,orders o,order_items i,bills b,audit_logs a LIMIT 0`);
}
export async function closeDatabase() {
  await pool?.close();
  pool = undefined;
}
