import { z } from 'zod';
import { AppError } from '../../lib/app-error.js';
import { audit, database, query } from '../../lib/database.js';
import { allowed, role, type Role, type Staff } from '../staff/staff.service.js';

const floor: Role[] = ['ADMIN', 'MANAGER'];
const kitchen: Role[] = ['KITCHEN'];
const admins: Role[] = ['ADMIN'];
type Definition = { group: string; label: string; roles: Role[]; requires?: string[] };
const catalog = {
  orders: { group: 'Orders', label: 'Order board', roles: floor },
  newOrder: { group: 'Orders', label: 'Create orders', roles: floor, requires: ['orders'] },
  accept: { group: 'Orders', label: 'Accept orders', roles: floor, requires: ['orders'] },
  reject: { group: 'Orders', label: 'Reject orders', roles: floor, requires: ['orders'] },
  serve: { group: 'Orders', label: 'Mark dishes served', roles: floor, requires: ['orders'] },
  kitchen: { group: 'Kitchen', label: 'Kitchen display', roles: kitchen },
  prepare: { group: 'Kitchen', label: 'Start preparation', roles: kitchen, requires: ['kitchen'] },
  ready: { group: 'Kitchen', label: 'Mark dishes ready', roles: kitchen, requires: ['kitchen'] },
  requests: {
    group: 'Orders',
    label: 'View and enter guest requests and dish notes',
    roles: [...floor, ...kitchen],
  },
  prices: { group: 'Menu & prices', label: 'View prices and totals', roles: floor },
  menu: { group: 'Menu & prices', label: 'Menu management', roles: floor },
  addDish: {
    group: 'Menu & prices',
    label: 'Add dishes',
    roles: floor,
    requires: ['menu', 'changePrice'],
  },
  editDish: {
    group: 'Menu & prices',
    label: 'Edit dish names and categories',
    roles: floor,
    requires: ['menu'],
  },
  changePrice: {
    group: 'Menu & prices',
    label: 'Change prices',
    roles: floor,
    requires: ['menu', 'prices'],
  },
  availability: {
    group: 'Menu & prices',
    label: 'Change dish availability',
    roles: floor,
    requires: ['menu'],
  },
  billing: { group: 'Billing', label: 'View table bills', roles: floor, requires: ['prices'] },
  finalize: { group: 'Billing', label: 'Finalize bills', roles: floor, requires: ['billing'] },
  payment: { group: 'Billing', label: 'Record counter payments', roles: floor, requires: ['billing'] },
  receipts: {
    group: 'Billing',
    label: 'View and print paid receipts',
    roles: floor,
    requires: ['billing'],
  },
  staff: { group: 'Staff', label: 'View staff directory', roles: admins },
  provision: { group: 'Staff', label: 'Add staff accounts', roles: admins, requires: ['staff'] },
  activate: { group: 'Staff', label: 'Enable or disable accounts', roles: admins, requires: ['staff'] },
} satisfies Record<string, Definition>;
export type Feature = keyof typeof catalog;
const keys = Object.keys(catalog) as Feature[];
function dependencies(key: Feature, workspace: Role): Feature[] {
  if (key === 'requests') return [workspace === 'KITCHEN' ? 'kitchen' : 'orders'];
  return ((catalog[key] as Definition).requires ?? []) as Feature[];
}
export const changeFeature = z.strictObject({
  role,
  feature: z.enum(keys as [Feature, ...Feature[]]),
  enabled: z.boolean(),
  version: z.number().int().nonnegative(),
});

type Row = { role: Role; disabled: Feature[]; version: number };
async function rows() {
  return query<Row>('SELECT role,disabled,version FROM staff_feature_settings ORDER BY role');
}
function describe(row: Row) {
  const eligible = keys.filter((k) => catalog[k].roles.includes(row.role));
  function active(key: Feature): boolean {
    return (
      eligible.includes(key) && !row.disabled.includes(key) && dependencies(key, row.role).every(active)
    );
  }
  return {
    role: row.role,
    version: row.version,
    features: eligible.map((key) => ({
      key,
      label:
        key === 'requests' && row.role === 'KITCHEN'
          ? 'View guest requests and dish notes'
          : catalog[key].label,
      group: key === 'requests' && row.role === 'KITCHEN' ? 'Kitchen' : catalog[key].group,
      enabled: !row.disabled.includes(key),
      active: active(key),
      blockedBy: dependencies(key, row.role)
        .filter((k) => !active(k))
        .map((k) => catalog[k].label),
    })),
  };
}
export async function settings() {
  return (await rows())
    .sort((a, b) => role.options.indexOf(a.role) - role.options.indexOf(b.role))
    .map(describe);
}
export async function updateSetting(actor: number, input: z.infer<typeof changeFeature>) {
  if (!catalog[input.feature].roles.includes(input.role))
    throw new AppError(400, 'ROLE_LIMIT', 'This feature cannot be assigned to that role.');
  await database().transaction(async (tx) => {
    const [updated] = await query(
      `UPDATE staff_feature_settings SET
       disabled=CASE WHEN $1 THEN array_remove(disabled,$2::text) ELSE array_append(array_remove(disabled,$2::text),$2::text) END,
       version=version+1 WHERE role=$3 AND version=$4 RETURNING role`,
      [input.enabled, input.feature, input.role, input.version],
      tx,
    );
    if (!updated)
      throw new AppError(
        409,
        'STALE_SETTINGS',
        'Another admin changed these settings. Review the latest values and try again.',
      );
    await audit(
      tx,
      actor,
      ['FEATURE', input.role, input.feature, input.enabled ? 'ON' : 'OFF'].join('.'),
      null,
    );
  });
  return settings();
}
export type Access = ReturnType<typeof makeAccess>;
function makeAccess(row: Row) {
  const features = describe(row)
    .features.filter((f) => f.active)
    .map((f) => f.key);
  const can = (feature: Feature) => features.includes(feature);
  function requireFeature(key: Feature) {
    if (!can(key))
      throw new AppError(403, 'FEATURE_DISABLED', 'This feature is disabled for your role.');
  }
  return { role: row.role, features, can, requireFeature };
}
// A workspace selects one of the signed-in user's roles. A header never grants a role.
export async function accessFor(user: Staff, requested: string | undefined, accepted: Role[]) {
  allowed(user, ...accepted);
  const workspace = requested ? role.parse(requested) : accepted.find((r) => user.roles.includes(r))!;
  allowed(user, workspace);
  if (!accepted.includes(workspace))
    throw new AppError(403, 'FORBIDDEN', 'This action belongs to a different workspace.');
  const [row] = await query<Row>(
    'SELECT role,disabled,version FROM staff_feature_settings WHERE role=$1',
    [workspace],
  );
  if (!row) throw new AppError(503, 'SETTINGS_UNAVAILABLE', 'Staff access settings are unavailable.');
  return makeAccess(row);
}
