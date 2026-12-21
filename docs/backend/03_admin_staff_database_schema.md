# Admin and staff database schema

This design proposes PostgreSQL and assumes one restaurant for the first release. It covers the Admin and Staff module. Orders, tables, menus, and billing will have their own schemas.

## Conventions

`PK` means primary key, `FK` means foreign key, and `UQ` means unique. Columns are required unless marked nullable. Store timestamps as `timestamptz` and use UUIDs for account, session, token, and audit event IDs. Create and update timestamps are set by the database or the persistence layer.

## Tables

| Table | Columns and constraints |
| --- | --- |
| `staff_accounts` | `id uuid PK`, `email text UQ` with trim and lowercase consistency enforced, `display_name text`, `password_hash text` nullable until setup, `status text` checked against `INVITED`, `ACTIVE`, and `DISABLED`, `created_at timestamptz`, `updated_at timestamptz`. `ACTIVE` requires a password hash. |
| `roles` | `code text PK`, `name text`. Seed `ADMIN`, `MANAGER`, and `KITCHEN`. |
| `permissions` | `code text PK`, `description text`. Seed one row per supported action. |
| `staff_roles` | `staff_id uuid FK → staff_accounts.id`, `role_code text FK → roles.code`, `assigned_at timestamptz`, `assigned_by_staff_id uuid FK → staff_accounts.id` nullable for bootstrap. Composite PK on `(staff_id, role_code)`. |
| `role_permissions` | `role_code text FK → roles.code`, `permission_code text FK → permissions.code`, `granted_at timestamptz`, `granted_by_staff_id uuid FK → staff_accounts.id` nullable for seeded grants. Composite PK on `(role_code, permission_code)`. |
| `staff_sessions` | `id uuid PK`, `staff_id uuid FK → staff_accounts.id`, `token_hash bytea UQ`, `created_at timestamptz`, `expires_at timestamptz`, `revoked_at timestamptz` nullable. Expiry must follow creation. |
| `staff_access_tokens` | `id uuid PK`, `staff_id uuid FK → staff_accounts.id`, `purpose text` checked against `SETUP` and `PASSWORD_RESET`, `token_hash bytea UQ`, `created_by_staff_id uuid FK → staff_accounts.id` nullable for bootstrap, `created_at timestamptz`, `expires_at timestamptz`, `used_at timestamptz` nullable, `revoked_at timestamptz` nullable. Expiry must follow creation. Used and revoked timestamps are mutually exclusive. |
| `staff_audit_events` | `id uuid PK`, `actor_staff_id uuid FK → staff_accounts.id` nullable for system actions, `action text`, `target_staff_id uuid FK → staff_accounts.id` nullable, `target_role_code text FK → roles.code` nullable, `correlation_id uuid`, `changes jsonb`, `created_at timestamptz`. Require at least one target. Store an allowlisted change summary. |
| `staff_setup_state` | `id smallint PK` constrained to `1`, `first_admin_staff_id uuid FK → staff_accounts.id` nullable, `bootstrapped_at timestamptz` nullable. Both bootstrap fields are set together. Seed the singleton row in the migration. |

## Default permissions

| Permission codes | Default roles |
| --- | --- |
| `staff.read`, `staff.create`, `staff.update`, `staff.reset_access`, `roles.read`, `roles.edit_permissions`, `audit.read` | Admin |
| `orders.read`, `orders.accept`, `orders.reject`, `orders.serve`, `requests.read`, `requests.resolve` | Admin, Manager |
| `kitchen.read`, `kitchen.mark_preparing`, `kitchen.mark_ready` | Admin, Kitchen |
| `menu.read`, `menu.set_availability`, `billing.finalize`, `billing.record_payment`, `billing.issue_receipt` | Admin, Manager |
| `menu.create_dish`, `menu.edit_dish`, `menu.change_price` | Admin |

Profile and password changes are available to each authenticated staff member for their own account. Effective permissions are the union of assigned roles. The API allows edits to operational grants for Manager and Kitchen and keeps account administration reserved for Admin.

## Account and transaction rules

1. **First admin.** The backend setup command locks the singleton row in a transaction. It creates an invited account, assigns `ADMIN`, stores a hashed setup token, writes an audit event, and records bootstrap completion together. A committed bootstrap prevents duplicate first-admin creation. If the original link expires before activation, a separate operator command can reissue a link for the same invited bootstrap account.
2. **Staff invitations.** An active admin creates an invited account, assigns its roles, and issues a one-time setup link. Completing setup consumes an unexpired token and activates the account with a password hash in one transaction. Accounts are created through these admin flows.
3. **Password recovery.** Revoke any outstanding token of the same purpose before issuing a replacement. Consume a reset token atomically with the password update and revoke existing sessions. A password reset preserves the account’s status and is accepted only for active accounts.
4. **Role and account changes.** Load grants for each authorized request. Deactivation revokes outstanding tokens and sessions. Serialize changes that can affect the number of active admins using the setup-state row lock. Once an active admin exists, a change must preserve at least one active admin. Record staff and permission changes in the same transaction as the associated audit event.
5. **Credential storage.** Store only hashes for passwords, session tokens, and setup or recovery tokens. Return or deliver raw tokens at issuance and omit them from logs and audit records. Generate a correlation ID for setup commands so CLI and HTTP audit events share the same field.

## Indexes and retention

- Use the unique indexes for email and token hash lookups. Add `staff_roles(role_code, staff_id)` for role membership checks and `role_permissions(permission_code)` for permission lookups.
- Index `staff_sessions(staff_id)` for revocation and index token and session expiry for cleanup. Use a partial unique index on `staff_access_tokens(staff_id, purpose)` for rows where `used_at` and `revoked_at` are null. When issuing a link, revoke any prior open row even if it already expired.
- Index audit events by `(created_at DESC, id DESC)` for pagination, `(target_staff_id, created_at DESC)` for account history, and `correlation_id` for tracing.
- Preserve referenced identities by disabling accounts instead of deleting them. Keep audit events append-only for the application. Confirm session lifetimes, token lifetimes, and audit retention before writing migrations.
