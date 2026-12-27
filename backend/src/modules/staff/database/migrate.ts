import { QueryTypes } from 'sequelize';
import type { StaffDatabase } from '../staff.types.ts';
import { allPermissions, defaultRoles, kitchenPermissions, managerPermissions } from './defaults.ts';

const initialSchema = `
CREATE TABLE IF NOT EXISTS staff_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  display_name text NOT NULL,
  password_hash text,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS roles (code text PRIMARY KEY, name text NOT NULL);
CREATE TABLE IF NOT EXISTS permissions (code text PRIMARY KEY, description text NOT NULL);
CREATE TABLE IF NOT EXISTS staff_roles (
  staff_id uuid NOT NULL REFERENCES staff_accounts(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  role_code text NOT NULL REFERENCES roles(code) ON DELETE RESTRICT ON UPDATE RESTRICT,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  assigned_by_staff_id uuid REFERENCES staff_accounts(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  PRIMARY KEY (staff_id, role_code)
);
CREATE TABLE IF NOT EXISTS role_permissions (
  role_code text NOT NULL REFERENCES roles(code) ON DELETE RESTRICT ON UPDATE RESTRICT,
  permission_code text NOT NULL REFERENCES permissions(code) ON DELETE RESTRICT ON UPDATE RESTRICT,
  granted_at timestamptz NOT NULL DEFAULT now(),
  granted_by_staff_id uuid REFERENCES staff_accounts(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  PRIMARY KEY (role_code, permission_code)
);
CREATE TABLE IF NOT EXISTS staff_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES staff_accounts(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  token_hash bytea NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE TABLE IF NOT EXISTS staff_access_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES staff_accounts(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  purpose text NOT NULL,
  token_hash bytea NOT NULL UNIQUE,
  created_by_staff_id uuid REFERENCES staff_accounts(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  revoked_at timestamptz
);
CREATE TABLE IF NOT EXISTS staff_setup_state (
  id smallint PRIMARY KEY DEFAULT 1,
  first_admin_staff_id uuid REFERENCES staff_accounts(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  bootstrapped_at timestamptz
);
CREATE INDEX IF NOT EXISTS staff_roles_role_code_staff_id ON staff_roles(role_code, staff_id);
CREATE INDEX IF NOT EXISTS role_permissions_permission_code ON role_permissions(permission_code);
CREATE INDEX IF NOT EXISTS staff_sessions_staff_id ON staff_sessions(staff_id);
CREATE INDEX IF NOT EXISTS staff_sessions_expires_at ON staff_sessions(expires_at);
CREATE INDEX IF NOT EXISTS staff_access_tokens_expires_at ON staff_access_tokens(expires_at);
CREATE UNIQUE INDEX IF NOT EXISTS staff_access_tokens_open_staff_purpose
  ON staff_access_tokens(staff_id, purpose) WHERE used_at IS NULL AND revoked_at IS NULL;
INSERT INTO staff_setup_state(id) VALUES (1) ON CONFLICT (id) DO NOTHING;
`;

const checks = [
  ['staff_accounts', 'staff_accounts_normalized_email', "email = lower(btrim(email)) AND email <> ''"],
  ['staff_accounts', 'staff_accounts_status', "status IN ('INVITED', 'ACTIVE', 'DISABLED')"],
  ['staff_accounts', 'staff_accounts_active_password', "status <> 'ACTIVE' OR (password_hash IS NOT NULL AND password_hash <> '')"],
  ['staff_sessions', 'staff_sessions_expiry', 'expires_at > created_at'],
  ['staff_access_tokens', 'staff_access_tokens_purpose', "purpose IN ('SETUP', 'PASSWORD_RESET')"],
  ['staff_access_tokens', 'staff_access_tokens_expiry', 'expires_at > created_at'],
  ['staff_access_tokens', 'staff_access_tokens_consumption', 'used_at IS NULL OR revoked_at IS NULL'],
  ['staff_setup_state', 'staff_setup_state_singleton', 'id = 1'],
  ['staff_setup_state', 'staff_setup_state_paired', '(first_admin_staff_id IS NULL) = (bootstrapped_at IS NULL)'],
] as const;

export async function migrateStaffDatabase({ sequelize, models }: StaffDatabase): Promise<void> {
  await sequelize.transaction(async (transaction) => {
    // Serialize migration runners across processes before creating the tracking table.
    await sequelize.query('SELECT pg_advisory_xact_lock(736482910)', { transaction });
    await sequelize.query(`CREATE TABLE IF NOT EXISTS staff_schema_migrations (
      name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now()
    )`, { transaction });
    const applied = await sequelize.query<{ name: string }>(
      "SELECT name FROM staff_schema_migrations WHERE name = '001_staff'",
      { type: QueryTypes.SELECT, transaction },
    );
    if (applied.length > 0) return;

    await sequelize.query(initialSchema, { transaction });
    for (const [table, name, expression] of checks) {
      await sequelize.query(`ALTER TABLE "${table}" ADD CONSTRAINT "${name}" CHECK (${expression})`, { transaction });
    }
    await models.Role.bulkCreate(defaultRoles, { transaction, ignoreDuplicates: true });
    await models.Permission.bulkCreate(
      Object.entries(allPermissions).map(([code, description]) => ({ code, description })),
      { transaction, ignoreDuplicates: true },
    );
    const grants = [
      ['ADMIN', Object.keys(allPermissions)],
      ['MANAGER', Object.keys(managerPermissions)],
      ['KITCHEN', Object.keys(kitchenPermissions)],
    ] as const;
    for (const [roleCode, permissions] of grants) {
      await models.RolePermission.bulkCreate(
        permissions.map((permissionCode) => ({ roleCode, permissionCode })),
        { transaction, ignoreDuplicates: true },
      );
    }
    await sequelize.query("INSERT INTO staff_schema_migrations(name) VALUES ('001_staff')", { transaction });
  });
}
