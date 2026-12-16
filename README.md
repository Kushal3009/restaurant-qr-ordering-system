# Restaurant QR ordering system

The staff application runs locally with Node.js 24, Express, TypeScript, Sequelize 6, PostgreSQL and Next.js. It serves one restaurant. Saffron Kitchen is the demonstration name. Staff currently enter orders on behalf of diners. Customer QR ordering and a payment provider are future work.

## Project folders

| Path | Contents |
| --- | --- |
| `backend/` | Express API, Sequelize database layer, authentication and restaurant operations |
| `backend/src/modules/features/` | Role feature catalog, access checks, admin settings and audit updates |
| `frontend/app/` | Next.js login, account and protected workspace routes |
| `frontend/src/features/` | Screens and forms for auth, orders, menu, billing, staff and feature access |
| `frontend/src/components/` | Shared navigation, page layout, toolbars and dialogs |
| `frontend/src/context/` | Current role, allowed features and common workspace actions |
| `frontend/src/hooks/` | Workspace polling, activity tracking and refresh handling |
| `frontend/src/services/` | Session lookups and API calls with CSRF protection |
| `frontend/src/utils/`, `types/`, `styles/` | Formatting, order rules, navigation, TypeScript types and styles |
| `test/backend/` | Vitest and Supertest checks for the API and database |
| `test/e2e/staff.spec.ts` | Playwright test covering staff sign-in, ordering, kitchen preparation and billing |

The repository root manages all three npm workspaces. Run the commands below from that folder.

## Start on Ubuntu

Use Node 24 from `.nvmrc`, npm, OpenSSL, and a local PostgreSQL installation with the server and client tools. PostgreSQL 18 is the tested version. Run the following in the project root as your regular user.

```bash
source ~/.nvm/nvm.sh
nvm use
npm ci
npm run db:up
npm run db:migrate
```

`db:up` creates a separate PostgreSQL cluster under `~/.local/share/restaurant-qr` on loopback port 56405. It generates separate credentials for the application and test databases and adds missing connection strings to the ignored `backend/.env`. It preserves existing values. Use the example file as a reference only. If `pg_config` finds the wrong PostgreSQL version, set `PG_BIN=/usr/lib/postgresql/18/bin` for the command.

For a new, empty local restaurant, choose either sample data or a single admin.

```bash
npm run demo:seed
```

The demo adds ten dishes, seven tickets and three accounts. Open `~/.local/share/restaurant-qr/demo-logins.txt` privately to find the generated temporary passwords for `admin@restaurant.test`, `manager@restaurant.test` and `kitchen@restaurant.test`. Change them on first use and delete the file after all three changes. Running the demo again on a populated database is blocked.

To start with only an administrator, skip the demo command and choose your own email and name.

```bash
npm run staff:create -- owner@example.test ADMIN "Restaurant owner"
```

Start both applications and open [Staff sign-in](http://localhost:3005/staff/login). Use the exact local hostname shown because request origins are checked.

```bash
npm run dev
```

For later restarts, run `npm run db:up`, `npm run db:migrate` and `npm run dev`. To use compiled builds, run `npm run build` followed by `npm start`. Stop the app with Ctrl+C and use `npm run db:down` to stop only the project database. Data persists between runs.

## Try a full service

Use separate browser profiles or a private window for different staff identities. Tabs in one profile share a session.

1. As admin or manager, open **Menu** to add dishes, update prices and toggle availability. Prices use rupees and store integer paise. Each submitted order keeps its original prices.
2. Open **Orders → New order**. Enter a table, add one or more dishes, enter any dish instructions or guest requests and send the order for approval. Another round on the same table joins the open visit.
3. Review the order and **Accept** or **Reject** with a reason. If a dish becomes unavailable before approval, resolve the issue with the guest and reject or restore availability. Rejected food never reaches the active kitchen queue or bill.
4. In **Kitchen**, check the **Active** queue or select **All** to see every ticket. Only kitchen staff can start approved dishes and mark each one ready. The kitchen view excludes prices and bills.
5. As admin or manager, mark ready dishes **Served**. In **Billing**, review the combined bill after all orders are resolved and all accepted dishes are served. Finalizing the bill locks the visit against further orders.
6. Verify full payment at the counter, then record cash, card or UPI and print the receipt from **Paid**. The app records the staff confirmation. It does not collect money electronically. A new order after settlement starts a fresh visit.

The browser updates every five seconds while visible. Use the refresh button to fetch changes immediately. Search by table, order number, dish or food note.

## Staff access

Admins manage staff under **Staff**. Managers have the same order, menu and counter permissions. Only staff explicitly assigned the kitchen role can change preparation status. Multi-role staff can switch between their authorized views.

```bash
npm run staff:create -- cook@example.test KITCHEN "Kitchen staff"
npm run staff:create -- lead@example.test MANAGER,KITCHEN "Shift lead"
npm run staff:reset -- cook@example.test
```

The commands print the new temporary password once. Keep it private. Password changes, administrative resets and disabling an account revoke existing sessions. A disabled account must be enabled separately.

## Control feature access

Sign in as an admin and open [Access](http://localhost:3005/staff/admin/access). Select Admin, Manager or Kitchen and switch a feature on or off. Settings apply to every account using that role. Existing access is enabled on first migration. An admin can always reopen Access. Signing in, changing a password and signing out remain available.

- To allow managers to read prices but prevent them from changing them, keep **View prices and totals** on and turn **Change prices** off. This also pauses **Add dishes**, which requires setting an initial price.
- Turning off **View prices and totals** removes prices from management responses and disables billing for that role. Turning off **Menu management** leaves only the available dish list needed to create orders if that separate action is on.
- Turning off **Guest requests and dish notes** removes instructions from that role's tickets. Leave this enabled for staff who need preparation instructions.
- Turning off a parent section temporarily disables dependent actions. Restoring it preserves their individual settings. The kitchen role cannot gain billing or management permissions through these switches.

The API checks the signed-in user's assigned roles and current settings on each new request. The visible workspace refreshes every five seconds and on focus. The browser clears affected open dialogs when permissions change. Staff with multiple roles can switch among their assigned workspaces.

`GET /api/v1/staff/workspaces/:role` returns the effective feature list. The admin-only `GET /api/v1/admin/features` returns each role's settings, version and dependencies. `PATCH /api/v1/admin/features` accepts `role`, `feature`, `enabled` and `version`. Changes are stored in PostgreSQL and audited. A stale update returns HTTP 409. A disabled operation returns HTTP 403.

## Checks and troubleshooting

```bash
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Use `npm test` for API checks. Run `npm run test:all` to run the API tests, build both applications and run the browser test.

Run browser checks with ports 3005 and 4105 free. Playwright uses the installed Google Chrome on Ubuntu or a Chromium installed via `npx playwright install chromium`. Set `BROWSER_PATH` to select another installed Chromium executable. Tests create records in `restaurant_ordering_test` only and do not truncate tables.

- Check [process health](http://127.0.0.1:4105/api/v1/health/live) and [database readiness](http://127.0.0.1:4105/api/v1/health/ready). For a 503, verify `db:up`, the selected local database and role, then run `db:migrate`.
- The API requires an isolated database named `restaurant_ordering` owned by a limited `restaurant_app` login. Both names use the `_test` suffix for tests. Sequelize verifies the actual database identity before use.
- Do not commit passwords, local environment files, PostgreSQL data or login files. The demo and local configuration are for development.
- The local board loads all orders. Add archival and pagination, shared rate limiting, production secrets and HTTPS before a real deployment. Tax rules, split tenders, refunds, online checkout and customer access are outside this staff release.

See [Phase 1](docs/PHASE_1_IMPLEMENTATION_PLAN.md) and [the full product roadmap](docs/RESTAURANT_ORDERING_IMPLEMENTATION_PLAN.md) for the larger plan. The commands above apply to the current code.
