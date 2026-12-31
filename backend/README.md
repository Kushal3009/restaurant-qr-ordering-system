# Restaurant backend

The staff module provides staff account management, login sessions, onboarding, password recovery, and role permissions using PostgreSQL and Sequelize. Staff models, validation, middleware, controllers, services, routes, and database migration live in `src/modules/staff/`.

## Run locally

Use Node.js 24 or newer and an existing PostgreSQL database. From `backend/`, install dependencies and create your local configuration.

```bash
npm ci
cp .env.example .env
```

Set `DATABASE_URL` in `.env` to your database connection URL. The application reads this file for development, startup, and staff commands.

```bash
npm run db:migrate
npm run staff:bootstrap -- admin@example.com "Restaurant Admin"
npm run dev
```

The migration creates the eight staff tables, database constraints, indexes, three default roles, 23 permissions, and initial permission grants. It records completion in `staff_schema_migrations`. Repeating the migration preserves subsequent permission edits. Migrations run in a transaction and serialize concurrent runners.

The menu migrations create `menu_categories` and `menu_items`, tracked separately in `menu_schema_migrations`. They seed ten default categories and twenty sample dishes (two per category) with INR prices, vegetarian/non-vegetarian labels, descriptions, and availability. Prices are stored as integer paise in `price_paise`; the API's `price` field uses the same unit. Sample rows have `is_sample = true` and need price review before real service. Reruns do not duplicate or overwrite existing records. Signed-in admins can read them through `GET /api/admin/menu/categories` and `GET /api/admin/menu/items`. Menu editing APIs remain future work.

The bootstrap command prints an invited admin account and `access.token`. Use that token with `POST /api/auth/complete-setup` to choose the admin password. Bootstrap can create the initial admin once. To replace an expired initial setup token before activation, run the following command.

```bash
npm run staff:reissue-bootstrap
```

For the compiled application, run the following commands.

```bash
npm run build
npm start
```

## Postman

Import both files from `postman/`.

- `Staff.postman_collection.json`
- `Local.postman_environment.json`

Select the **Restaurant Local** environment. Set `baseUrl`, `adminEmail`, and `adminPassword`. For the first run, paste the bootstrap command's `access.token` into `adminSetupToken`. Run the collection in order. Its first request activates the admin and clears the setup token. On subsequent runs, that request skips automatically.

The collection contains 33 requests and 36 assertions. It creates a staff member with a unique email, completes setup, logs in, exercises account and role updates, changes and resets passwords, disables and reactivates the account, and logs out. It restores Manager permissions after checking permission updates. The created account remains available in the development database.

Runtime tokens are saved in the selected Postman environment. Keep that environment local when it contains real credentials.

## Staff endpoints

Send request bodies as JSON. Authenticated requests use `Authorization: Bearer <token>`. Login returns the raw session token once. Responses containing account data include public profile fields and effective permissions.

| Method | Path | Access | Request or result |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | Public | `email`, `password`. Returns token, expiry, and staff profile. |
| POST | `/api/auth/complete-setup` | Public with one-time token | `token`, `password`. Completes invitation setup or password reset. |
| POST | `/api/auth/logout` | Signed-in staff | Revokes the current session. Returns 204. |
| GET | `/api/auth/me` | Signed-in staff | Returns own profile, roles, and permissions. |
| PATCH | `/api/auth/me` | Signed-in staff | `displayName`. Updates own name. |
| POST | `/api/auth/change-password` | Signed-in staff | `currentPassword`, `newPassword`. Revokes all own sessions and open setup/reset tokens. Returns 204. |
| GET | `/api/admin/staff` | Admin | Lists staff. Supports `page`, `limit`, `status`, and `search`. |
| GET | `/api/admin/staff/:id` | Admin | Returns one staff profile. |
| POST | `/api/admin/staff` | Admin | `email`, `displayName`, `roles`. Creates an invited account and returns its setup token. Returns 201. |
| PATCH | `/api/admin/staff/:id` | Admin | Any of `email`, `displayName`, `status`, `roles`. |
| POST | `/api/admin/staff/:id/reset-access` | Admin | Issues a replacement setup token for invited staff or a password reset token for active staff. Revokes existing sessions. |
| GET | `/api/admin/roles` | Admin | Lists roles, grants, and available permissions. |
| PATCH | `/api/admin/roles/:role/permissions` | Admin | `permissions`, an array replacing the role's operational grants. |

`GET /` returns the API name. `GET /health` checks the PostgreSQL connection and returns 200 or 503.

## Account behavior

- Roles are `ADMIN`, `MANAGER`, and `KITCHEN`. A staff member can have several roles. Permissions combine all assigned roles.
- Admin permissions are fixed. Admins can adjust operational grants for Manager and Kitchen. Account administration permissions remain reserved for Admin.
- Passwords contain 12 to 128 characters. Passwords are hashed with Argon2id. Session, setup, and reset tokens are generated randomly and stored as SHA-256 hashes.
- Email addresses are trimmed and lowercased. Duplicate emails return 409.
- Accounts start as `INVITED`. Completing setup sets a password and activates the account. Admins can set status to `ACTIVE` or `DISABLED`. Activation requires completed setup. To restore a disabled account that has never completed setup, set its status to `INVITED` and issue a new setup token through reset-access. Accounts that completed setup use active or disabled status.
- Setup and password reset tokens are returned to the admin for manual sharing with the staff member. The operator receives the first admin's setup token from the CLI.
- Setup and reset tokens are single use. Replacement tokens revoke their predecessor, including an expired predecessor. Completing setup or password reset revokes other open tokens and all sessions for that account.
- Deactivation revokes all sessions and open access tokens. Reactivation requires a fresh login.
- Role and permission changes take effect on the next authenticated request. Account mutations recheck the actor's session and Admin role inside their transaction.
- The final active admin is protected against deactivation and removal of the Admin role. Account changes use the setup singleton row lock so this rule also holds for concurrent requests and multiple API processes.
- Account removal uses `DISABLED` status to preserve staff references.

Sessions default to 8 hours, setup tokens to 24 hours, and password reset tokens to 1 hour. Configure `STAFF_SESSION_SECONDS`, `STAFF_SETUP_SECONDS`, and `STAFF_RESET_SECONDS` in `.env`. Each accepts an integer from 60 to 2,592,000 seconds.

Authentication endpoints share a limit of 30 attempts per IP address per 15 minutes. The limiter keeps counters in each API process. The app uses the direct connection's IP address.

API responses use `Cache-Control: no-store`. Request logs contain the endpoint, response status, and correlation ID. Error responses include an `error` message and `correlationId`, with field details for validation failures. Common status codes are 400 for invalid input or unusable setup tokens, 401 for invalid credentials or sessions, 403 for access restrictions, 404 for missing accounts, 409 for conflicting account changes, and 429 for rate limits.

## Verify

```bash
npm run typecheck
npm run build
npm run test:staff
```

The integration tests start an isolated PostgreSQL instance using `pg_config`, `initdb`, and `pg_ctl`, then remove it when finished. Run them as a regular user with PostgreSQL server binaries installed.

To include an actual Newman run of the Postman collection, use the following command. The first run downloads Newman through `npx`.

```bash
RUN_POSTMAN=1 npm run test:staff
```
