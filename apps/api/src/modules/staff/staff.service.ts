import { createHash, randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { audit, database, query, type Tx } from '../../lib/database.js';
import { AppError } from '../../lib/app-error.js';

export const role = z.enum(['ADMIN', 'MANAGER', 'KITCHEN']);
export type Role = z.infer<typeof role>;
const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(12, 'Use 12 or more characters.').max(128);
export const provision = z.strictObject({
  name: z.string().trim().min(1).max(80),
  email,
  roles: z
    .array(role)
    .min(1)
    .max(3)
    .transform((r) => [...new Set(r)]),
});
export const credentials = z.strictObject({ email, password: z.string().min(1).max(128) });
export const change = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: password,
});
export type Staff = {
  id: number;
  name: string;
  email: string;
  roles: Role[];
  mustChange: boolean;
  version: number;
};
type Account = Staff & { active: boolean; password_hash: string };
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const randomToken = () => randomBytes(32).toString('hex');
export const temporaryPassword = () => randomBytes(15).toString('base64url');
const hash = (p: string) =>
  argon2.hash(p, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
const dummy = hash(randomToken());
const roles = `ARRAY(SELECT role FROM staff_user_roles WHERE user_id=u.id ORDER BY role)`;
const fields = `u.id,u.name,u.email,u.version,u.must_change AS "mustChange",${roles} AS roles`;
function invalid(): never {
  throw new AppError(401, 'INVALID_LOGIN', 'The email or password is incorrect.');
}
function expired(): never {
  throw new AppError(401, 'SESSION_EXPIRED', 'Please sign in again.');
}
export function allowed(user: Staff, ...roles: Role[]) {
  if (user.mustChange)
    throw new AppError(403, 'CHANGE_REQUIRED', 'Change your temporary password first.');
  if (!user.roles.some((r) => roles.includes(r)))
    throw new AppError(403, 'FORBIDDEN', 'Your role does not allow this action.');
}
export async function signIn(input: z.infer<typeof credentials>) {
  const [account] = await query<Account>(
    `SELECT ${fields},active,password_hash FROM staff_users u WHERE email=$1`,
    [input.email],
  );
  const verified = await argon2.verify(account?.password_hash ?? (await dummy), input.password);
  if (!verified || !account?.active || !account.roles.length) invalid();
  const token = randomToken();
  const user = await database().transaction(async (tx) => {
    const [staff] = await query<Staff>(
      `SELECT ${fields} FROM staff_users u WHERE id=$1 AND version=$2 AND active FOR UPDATE`,
      [account.id, account.version],
      tx,
    );
    if (!staff || !staff.roles.length) invalid();
    await query('DELETE FROM staff_sessions WHERE expires_at<=now()', [], tx);
    await query(
      `INSERT INTO staff_sessions(token_hash,user_id,version,expires_at) VALUES($1,$2,$3,now()+$4*interval '1 hour')`,
      [digest(token), staff.id, staff.version, env.SESSION_HOURS],
      tx,
    );
    await audit(tx, staff.id, 'LOGIN', staff.id);
    return staff;
  });
  return { token, user };
}
export async function identify(token: string, touch: boolean) {
  if (!token) expired();
  const [staff] = await query<Staff>(
    `SELECT ${fields} FROM staff_users u JOIN staff_sessions s ON s.user_id=u.id AND s.version=u.version
 WHERE s.token_hash=$1 AND u.active AND expires_at>now() AND last_seen>now()-$2*interval '1 minute'`,
    [digest(token), env.SESSION_IDLE_MINUTES],
  );
  if (!staff || !staff.roles.length) expired();
  if (touch)
    await query('UPDATE staff_sessions SET last_seen=now() WHERE token_hash=$1', [digest(token)]);
  return staff;
}
export async function logout(token: string) {
  await query('DELETE FROM staff_sessions WHERE token_hash=$1', [digest(token)]);
}
export async function createUser(
  input: z.infer<typeof provision>,
  secret: string,
  actor: number | null = null,
  mustChange = true,
) {
  const hashed = await hash(password.parse(secret));
  return database().transaction(async (tx) => {
    const [u] = await query<{ id: number }>(
      'INSERT INTO staff_users(name,email,password_hash,must_change) VALUES($1,$2,$3,$4) RETURNING id',
      [input.name, input.email, hashed, mustChange],
      tx,
    );
    for (const r of input.roles)
      await query('INSERT INTO staff_user_roles(user_id,role) VALUES($1,$2)', [u!.id, r], tx);
    await audit(tx, actor, 'CREATE_STAFF', u!.id);
    return u!.id;
  });
}
async function revoke(tx: Tx, id: number) {
  await query('DELETE FROM staff_sessions WHERE user_id=$1', [id], tx);
}
export async function changePassword(staff: Staff, input: z.infer<typeof change>) {
  const [account] = await query<{ password_hash: string }>(
    'SELECT password_hash FROM staff_users WHERE id=$1 AND version=$2',
    [staff.id, staff.version],
  );
  if (!account || !(await argon2.verify(account.password_hash, input.currentPassword)))
    throw new AppError(400, 'INCORRECT_PASSWORD', 'The current password is incorrect.');
  if (input.currentPassword === input.newPassword)
    throw new AppError(400, 'REUSE', 'Choose a different password.');
  await updatePassword(staff.email, input.newPassword, staff);
}
export async function updatePassword(address: string, secret: string, staff?: Staff) {
  const hashed = await hash(password.parse(secret));
  await database().transaction(async (tx) => {
    const [u] = await query<{ id: number }>(
      `UPDATE staff_users SET password_hash=$1,must_change=$2,version=version+1 WHERE email=$3 AND ($4::int IS NULL OR version=$4) RETURNING id`,
      [hashed, !staff, email.parse(address), staff?.version ?? null],
      tx,
    );
    if (!u) expired();
    await revoke(tx, u.id);
    await audit(tx, staff?.id ?? null, staff ? 'CHANGE_PASSWORD' : 'RESET_PASSWORD', u.id);
  });
}
export function listStaff() {
  return query<Staff & { active: boolean }>(
    `SELECT ${fields},u.active FROM staff_users u ORDER BY u.name`,
  );
}
export async function setActive(staff: Staff, id: number, active: boolean) {
  if (staff.id === id) throw new AppError(409, 'OWN_ACCOUNT', 'You cannot disable your own account.');
  await database().transaction(async (tx) => {
    await query('SELECT pg_advisory_xact_lock(711006)', [], tx);
    if (!active) {
      const [other] = await query(
        "SELECT 1 FROM staff_users u JOIN staff_user_roles r ON r.user_id=u.id WHERE role='ADMIN' AND u.active AND u.id<>$1",
        [id],
        tx,
      );
      if (!other) throw new AppError(409, 'LAST_ADMIN', 'Keep at least one active admin.');
    }
    const [target] = await query(
      'UPDATE staff_users SET active=$1,version=version+1 WHERE id=$2 RETURNING id',
      [active, id],
      tx,
    );
    if (!target) throw new AppError(404, 'NOT_FOUND', 'Staff account not found.');
    await revoke(tx, id);
    await audit(tx, staff.id, active ? 'ENABLE' : 'DISABLE', id);
  });
}
export async function restaurant() {
  const [row] = await query<{ name: string; currency: string; timezone: string }>(
    'SELECT name,currency,timezone FROM restaurants WHERE id=1',
  );
  if (!row) throw new AppError(503, 'NOT_READY', 'Restaurant setup is incomplete.');
  return row;
}
