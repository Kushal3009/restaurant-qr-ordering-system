# Phase 1 — Restaurant Application Foundation

**Project:** Restaurant QR ordering and kitchen management  
**Working folder:** `/run/media/kushal/DATA/Projects/E-commerce`  
**Document location on the PC:** `docs/PHASE_1_IMPLEMENTATION_PLAN.md`  
**Parent specification:** `docs/RESTAURANT_ORDERING_IMPLEMENTATION_PLAN.md`  
**Status:** Revised implementation plan — local native development first; Docker is deferred until after the application works and passes local tests. Planning documents are complete; application implementation and its acceptance tests are upcoming.

## 1. Phase 1 outcome

Deliver a reproducible local application foundation: a Next.js website, an Express API, an isolated PostgreSQL database, initial migrations, real staff authentication, server-enforced role permissions, protected staff layouts, useful errors, structured logs, and documented development commands.

The end-of-phase demonstration is: start the project, verify API/database readiness, sign in as a real development staff account, enter an authorized workspace, deny access to an unauthorized workspace, refresh without losing a valid session, log out, and verify that the old session no longer works.

Also deliver a reviewed design contract for the future customer, manager, kitchen, admin, and payment experiences. Screen designs use clearly labelled synthetic examples; real application shells use actual authenticated identity and restaurant context.

The master plan's QR-to-order-to-approval-to-kitchen demonstration spans later feature phases. Phase 1 prepares the foundation for that flow rather than claiming it already works.

## 2. Verified starting position on the PC

The following facts were checked during this planning turn:

| Check | Observation | Planning consequence |
| --- | --- | --- |
| Project path | `/run/media/kushal/DATA/Projects/E-commerce` | Use this existing folder |
| Project contents before documentation | Empty | Set up a new application rather than migrate existing code |
| Git | Available; Git 2.53.0; folder is not a Git worktree | Initialize a local repository during implementation |
| Node.js / npm / pnpm | Not available in the connected terminal, including the login-shell check | Install supported Node.js and npm locally before implementation |
| Docker | Docker 29.8.2; daemon responds | Available, but deliberately not used in Phase 1 |
| Compose | Docker Compose v5.5.0 available | Consider it only after local application development and tests |
| PostgreSQL tooling | `psql` client 18.7 available | Optional local database inspection; this does not identify any existing server version |
| Existing database listeners | Host ports 5432 and 55432 are occupied | Inspect the local PostgreSQL server/databases; use an isolated database and role without modifying existing projects |
| Proposed web/API ports | 3005 and 4105 were free | Use these as configurable defaults |
| Proposed database host port | 55435 was free | Reserved as a possible alternate port if a separate local PostgreSQL instance is necessary |
| Parent project instruction file | No `/projects/AGENTS.md` found | Recheck any instructions created before implementation |

Port availability is a snapshot and must be checked again immediately before starting services. An occupied port is resolved through configuration, without terminating an unrelated project.

No runtime installation, database creation, dependency installation, repository initialization, or application startup is represented as completed by this planning document.

## 3. Requirements and decisions

### Confirmed requirements

- One restaurant for the initial release.
- Both online payment and payment at the counter.
- Customers access the menu from their table by scanning a QR code.
- Dish details explain what the food is.
- Manager approval is required before kitchen preparation.
- An admin can mark a dish unavailable.
- The project belongs in the existing E-commerce folder on the PC.

### Proposed product defaults carried forward

| Topic | Proposed baseline | First implementation dependency |
| --- | --- | --- |
| Customer account | Guest ordering without mandatory registration | Phase 2/3 session and customer work |
| Table access | Permanent menu QR plus a fresh code per seating | Phase 2 |
| Approval | Whole submitted order approved or rejected | Phase 3/4 |
| Preparation | Progress recorded per approved dish line | Phase 5 |
| Additional food | New submission within the existing dining session | Phase 3 |
| Billing | One combined final bill for the visit | Phase 6 |
| Payment timing | After the meal | Phase 6/7 |
| Payer | One designated payer for a full bill | Phase 6/7 |
| Availability | Manual flag, without finite-stock reservation | Phase 2 |
| Currency/time zone | Configurable; proposed INR and Asia/Kolkata | Configuration now; money/reporting later |
| Provider | Razorpay candidate, pending merchant suitability | Phase 7 |
| Initial language | English | Interface/content work |

Keep these labelled as proposed defaults rather than rewriting them as separately confirmed user decisions. They provide a usable design baseline. Restaurant branding, final menu content, exact tax/charge policy, and merchant activation do not block the technical foundation.

### Technical decisions to establish

Use a single repository, locally installed Node.js/npm, npm workspaces, one lockfile, TypeScript, a Next.js frontend, an Express backend, a locally accessible PostgreSQL database, and Prisma. Keep business logic and database access in backend service functions. Use server-side staff sessions and a same-origin browser API path. Select exact supported dependency versions and test tooling before generating the application. Dockerization is a separate post-development milestone.

Record decisions and their rationale in `docs/architecture-decisions.md`, including the circumstances under which they should be revisited.

## 4. Exact Phase 1 scope

| Area | Working implementation in Phase 1 | Design or later implementation |
| --- | --- | --- |
| Local development | Native Node/npm processes, local PostgreSQL access, configuration, commands, dependency lockfile and health checks | Docker packaging and deployment after the app is locally proven |
| Database | Restaurant/staff/role/session/audit foundation and migrations | Menu, table, order, bill, payment and event-processing migrations in their feature phases |
| Staff identity | Login, session lookup, logout, expiry/revocation, password change, secure account tooling | Staff-management UI and invitations later |
| Authorization | Fixed roles, explicit permissions, backend checks, protected routes | Custom role editor later |
| Frontend | Real login, role selection, public shell, protected staff shells, common states | Restaurant business screens are wireframes during Phase 1 |
| Customer ordering | Route/state/API designs | Guest joining, cart persistence and order submission in Phase 2/3 |
| Manager/kitchen | Authorized layouts and design contracts | Order review and preparation in Phase 4/5 |
| Billing/payment | Domain boundaries and screen/API designs preserve both payment methods | Counter collection in Phase 6; online provider integration in Phase 7 |
| Live updates | Event names/audience/reconnect principles documented | Socket.IO and durable event dispatcher in the relevant feature phases |
| Quality | Foundation tests, builds, clean-start rehearsal, setup documentation | Full service simulation and production hardening later |

Public staff registration, customer email verification, SMTP/SMS integration, payment-provider keys, Redis, and a queue worker are not dependencies for the Phase 1 completion gate.

## 5. Repository and ownership plan

Keep the physical folder name `E-commerce`; use `restaurant-ordering` for npm package identifiers.

| Planned path | Responsibility |
| --- | --- |
| `apps/web/` | Next.js application, route layouts, UI components, frontend API client |
| `apps/api/` | Express application, controllers, service functions, middleware, database configuration |
| `apps/api/src/modules/auth/` | Staff authentication controllers, services, validation and routes |
| `apps/api/src/modules/restaurant/` | Sanitized restaurant context and the protected foundation read |
| `apps/api/src/modules/staff/` | Staff lookup/provisioning/password services used by auth and tooling |
| `apps/api/src/middleware/` | Request context, authentication, authorization, validation and error middleware |
| `apps/api/src/config/` | Validated environment and server configuration |
| `apps/api/src/lib/` | Database client, structured logger and focused shared backend utilities |
| `apps/api/prisma/` | Version-appropriate Prisma schema and checked-in migrations |
| `apps/api/scripts/` | Base seeding, secure admin bootstrap, staff setup/reset tools |
| `packages/contracts/` | Safe shared DTOs, validation contracts, permission identifiers and error codes |
| `packages/config/` | Shared TypeScript/lint/format configuration where genuinely reused |
| `tests/e2e/` | Browser authentication and authorization checks |
| `scripts/verify.sh` | Local verification commands using Node/npm and a protected isolated test database |
| `docs/` | Master/phase plans, decisions, wireframes, API contract and setup evidence |
| Docker/Compose files | Explicitly deferred until the locally developed application is tested and ready to package |
| `.env.example` | Documented variable names and safe examples only |
| `package.json`, `package-lock.json` | Workspace definitions, commands and exact dependency graph |
| `README.md` | How to set up, start, verify and troubleshoot the foundation |

Use this structure because the folder is empty. Do not create speculative empty service modules for every future feature. Introduce a module with its first real behavior.

Shared contracts must not import the database client, server secrets, provider clients, or server-only modules into the browser. The frontend never uses an ORM client directly. All database access remains inside backend services.

During implementation, initialize a local Git repository and establish a working branch such as `phase-1-foundation`. Add ignore rules for secrets, generated output, dependency folders, local database files, and test artifacts. Remote repository creation/publishing is a separate operation and is not required to run the project locally.

## 6. Runtime and dependency baseline

| Component | Proposed baseline | Version policy |
| --- | --- | --- |
| Node.js | Supported Node 24 LTS line installed locally | Select a maintained patch and use the same runtime in API, web and tests |
| Package manager | Local npm supplied with Node | One workspace lockfile; reproducible `npm ci` after lockfile creation |
| Frontend | Stable Next.js 16 line with its compatible React version | Pin compatible maintained packages; no preview framework build |
| Styling | Tailwind and a small accessible component foundation | Install only what the initial layouts use |
| Backend | Express 5 and TypeScript | ESM configuration consistent across build and runtime |
| Database | Existing local PostgreSQL service if suitable, otherwise a separate local PostgreSQL installation | Use dedicated development/test databases and restricted roles; never reuse an unrelated project's database |
| ORM | Maintained Prisma 7 line as the initial target | Pin CLI/client/adapter versions consistently; verify support at setup |
| Validation | Zod or equivalent shared schema validator | Use one request-validation convention |
| Logging | Pino with readable development formatting | Structured JSON for non-development environments |
| Password hashing | Argon2id implementation | Benchmark appropriate settings in the selected runtime |
| Tests | Vitest or equivalent, HTTP integration tooling, Playwright | Choose one service-test runner and avoid duplicate frameworks |

Node's official release table identifies the supported LTS lines; Prisma's version-specific requirements and the Next.js installation guide should be checked together. The Prisma documentation currently identifies ORM 8 as a release candidate, so do not accidentally move the project to an unreviewed major through an unpinned scaffolder. References: [Node releases](https://nodejs.org/en/about/previous-releases), [Next.js installation](https://nextjs.org/docs/app/getting-started/installation), [Prisma 7 requirements](https://www.prisma.io/docs/orm/v7/reference/system-requirements), and [Prisma release status](https://www.prisma.io/docs/orm/release-status).

Exact patch versions are an implementation preflight decision, not versions already installed in the E-commerce folder.

## 7. Native local development, ports, and startup

Develop and run everything directly on the PC first. Install a maintained Node.js LTS release (prefer a version manager), confirm local npm and Git, and use the PostgreSQL service already on the machine if an isolated project database can be safely created. Do not stop, reset or change any existing databases. If separate server isolation is needed, configure another native PostgreSQL instance on its own port. No Dockerfiles, images, Compose services or container requirement belong in Phase 1.

| Service | Browser/host address | Local process connection |
| --- | --- | --- |
| Web | `http://localhost:3005` | Next.js development process |
| API | `http://localhost:4105` | Express development process |
| Database | Existing PostgreSQL listener at `127.0.0.1:5432` or a deliberately configured alternative | API uses a project-specific DB user and database; verify listener details first |

The browser calls relative paths such as `/api/v1/staff/auth/me` through the website origin. The Next.js development proxy forwards those calls to `http://localhost:4105` using server-only configuration.

Standardize browser testing on `http://localhost:3005`. If another hostname or a phone on the local network is used later, deliberately configure its origin and cookie behavior. Avoid the localhost-versus-127.0.0.1 mismatch seen in other local projects.

Default host bindings should remain local. A separate mobile-preview configuration may expose the web port on the local network while keeping the database and API debug ports restricted. A production configuration will use HTTPS and production cookie settings.

Startup should have an explicit order:

1. Confirm the local PostgreSQL service is reachable and create a separate project database/user.
2. Apply checked-in migrations and run safe base seeds with npm commands.
3. Start the Express API and verify schema readiness.
4. Start the Next.js frontend and verify proxy/API connectivity.

Provide local scripts for concurrent web/API development and separate scripts to run them independently in VS Code terminals. Confirm local file watching works on the mounted DATA drive. Set up a separate native database named `restaurant_ordering_test` with distinct restricted test credentials. Automated tests verify their actual database identity and refuse to reset development or unrelated databases. Ordinary local restarts preserve development data.

## 8. Environment configuration

Validate configuration before accepting requests. Missing database configuration or an invalid origin should produce a clear startup diagnostic without printing its secret value.

| Configuration | Purpose |
| --- | --- |
| `NODE_ENV` | Development/test/production behavior |
| `APP_NAME` | App/log identity |
| `APP_ORIGIN` | Canonical browser origin, initially localhost:3005 |
| `WEB_PORT`, `API_PORT`, `DB_PORT` | Configurable local service/database ports |
| `API_INTERNAL_URL` | Server-only proxy destination, initially `http://localhost:4105` |
| `DATABASE_URL` | Project-specific connection string, server only |
| `TEST_DATABASE_URL` | Separate test database; never alias to development |
| `SESSION_COOKIE_NAME` | App-specific name to avoid collisions with other local projects |
| `SESSION_IDLE_TIMEOUT_MINUTES` | Configurable staff inactivity policy |
| `SESSION_ABSOLUTE_TIMEOUT_HOURS` | Maximum staff session lifetime |
| CSRF/session secrets | Generated private values required by the selected session/CSRF strategy |
| `LOG_LEVEL` | Environment-appropriate logging |
| `RESTAURANT_NAME`, `RESTAURANT_CURRENCY`, `RESTAURANT_TIMEZONE` | Provisional development seed settings |

Use `.env.example` with safe placeholders and a real local `.env` excluded from Git. Secret values must never use a browser-public prefix or be returned by a configuration endpoint. Payment secrets are not required or validated until their integration phase.

The README should explain the local URLs, selected PostgreSQL port and database, and the difference between browser-facing and server-only configuration. This avoids common connection-refused configuration errors.

## 9. Database foundation and migrations

Implement six application tables for Phase 1. Keep the full restaurant ERD in documentation, then add future tables with their owning feature phases.

| Table | Core data | Constraints and behavior |
| --- | --- | --- |
| `restaurants` | ID, name, currency, IANA time zone, active status, UTC timestamps | Seed one clearly identified development restaurant |
| `staff_users` | ID, restaurant ID, display name, normalized login email, password hash, active state, password-change flag, authentication version, timestamps | Unique email within the documented restaurant login scope; never expose the hash |
| `staff_roles` | ID, fixed role key, label | Unique keys `ADMIN`, `MANAGER`, `KITCHEN` |
| `staff_user_roles` | User/role assignments | Unique pair; explicit multi-role support |
| `staff_sessions` | User reference, token hash, captured authentication version, creation/expiry/last-active times, revocation, session-bound CSRF data as required | Unique token hash; indexed expiry and user lookups |
| `audit_logs` | Restaurant, actor/system actor, action, target, request ID, time, sanitized context | Record identity/session/account events without credentials |

Use a fixed version-controlled permission map for these roles. A configurable role/permission editor is not required for this phase.

For the single-restaurant login, resolve the configured restaurant server-side; do not let an arbitrary browser-supplied restaurant ID choose the authorization scope. Persist timestamps in UTC and display them using the configured restaurant time zone.

### Migration and seed workflow

- Check migrations into Git.
- Generate new migrations deliberately during development; ordinary startup applies checked-in migrations rather than creating schema changes automatically.
- Provide an idempotent base seed for restaurant identity and fixed roles.
- Provision the first admin through an explicit bootstrap command with a masked password input or another protected local secret source.
- A repeated seed/bootstrap must not duplicate accounts, reset passwords, reactivate disabled users, or add privileges unexpectedly.
- Development manager/kitchen accounts are created through a separate explicit fixture/provisioning command.
- Provide account-disable/reset tooling until the staff-management UI exists. Sensitive changes are audited and revoke affected sessions.
- Use the dedicated test database service for migrations, fixtures, and destructive test cleanup. Before any such operation, verify the actual database name and database role against the configured test target. Comparing URL strings alone is insufficient because different hostnames can identify the same server/database. Development credentials must not be available to the test runner.

The full ERD should reserve the relationships between tables, dining sessions, participants, orders, dishes, bills, payment intents/attempts, refunds, outbox events, and provider-event inbox records. Those future designs do not count as implemented database features.

## 10. Staff authentication

### Required capabilities

Implement login, current-user lookup, logout, change-password, server-side session expiry/revocation, and secure administrative provisioning/reset tools. Public staff signup and email verification are not needed for the restaurant's controlled staff accounts.

### Login flow

1. Validate the request format and apply login rate limits.
2. Validate the permitted origin and pre-login CSRF defense.
3. Resolve the configured restaurant and normalized email.
4. Verify the password hash; use a uniform invalid-credentials response for unknown email, wrong password, or disabled account.
5. Create a fresh opaque session and replace any pre-authentication session material as required.
6. Store the session token hash and expiry state in PostgreSQL.
7. Set an app-specific HTTP-only cookie and return a safe user/permission response.
8. If a password change is required, allow only current-user lookup, CSRF acquisition, password change and logout until it succeeds. Otherwise, show the appropriate workspace or a workspace selector for a multi-role user.

Use a maintained Argon2id library and appropriate parameters. OWASP recommends modern password hashing, including Argon2id, rather than storing plaintext passwords or using a fast general-purpose hash for them. See [password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

### Session behavior

Use random opaque credentials stored in an HTTP-only cookie; persist only their hash in the session table. Use host-only, app-specific cookie names and a path that works for both page and API access. Production cookies require Secure; a deliberate development-only HTTP exception must not leak into production settings.

Define configurable idle and absolute timeouts. Proposed starting settings are a 60-minute idle timeout and a 12-hour absolute lifetime, to be tuned to restaurant shifts. Backend checks enforce expiry. Health probes must not keep staff sessions alive.

On every protected request, verify the session, user active status, current restaurant, and current permissions. A role removed or account disabled must affect existing sessions. Avoid indefinite cached permissions in browser state or a long-lived token.

Logout revokes the current session in the database and clears its cookie. Password changes/reset update the password, increment the user's authentication version, and revoke existing sessions in one transaction; the user signs in again. Login must fence session creation against the credential version it verified, using an appropriate lock/version check. Every protected request checks the session's captured authentication version against the user. This prevents a concurrent login that verified the old password from creating usable access after a reset. Session tokens must not be stored in browser localStorage.

Include session-bound CSRF protection for cookie-authenticated writes, explicit login protection, safe redirect destinations, and a strict origin policy. Do not assume SameSite cookies alone provide the complete CSRF design. References: [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

Document that a simple single-instance login limiter loses counters on process restart; if that implementation is selected for Phase 1, persistent/distributed enforcement is a production hardening requirement. Do not claim cross-instance protection from a process-local limiter.

## 11. Authorization and role workspaces

| Role | Initial workspace permission | Later responsibilities already reflected in the contract |
| --- | --- | --- |
| `ADMIN` | Admin workspace and protected restaurant configuration read | Menu/table/staff settings and permitted reports/refunds |
| `MANAGER` | Manager workspace | Order review, visits, serving, bills and permitted counter settlement |
| `KITCHEN` | Kitchen workspace | Approved preparation work and issue acknowledgement |

The role permission map is the backend source of truth. Navigation uses the safe permissions returned by the backend, but hiding a link is never the security check.

`ADMIN` is not an unconditional bypass of all operational permissions. An owner who needs manager operations receives `MANAGER` explicitly as an additional role. Tests must include both single-role and multi-role identities.

Use real protected resources to demonstrate authorization, such as the admin restaurant-configuration read. For manager/kitchen shells, use a guarded workspace-context endpoint returning safe identity/configuration/capability information, without inventing live order data. The same backend permission policy must govern direct endpoint access and page loaders.

Do not create a client-only role switch that changes authority. A workspace selector changes the view among roles the server has already granted.

## 12. Phase 1 API contract

Version the API under `/api/v1`. The endpoint names below are proposed implementation contracts.

| Method/path | Access | Working behavior |
| --- | --- | --- |
| `GET /health/live` | Health probe | Process liveness; does not require the database |
| `GET /health/ready` | Health probe | Bounded database/schema readiness; safe 503 when not ready |
| `GET /public/restaurant` | Public | Sanitized restaurant identity/currency/time zone for the shell |
| `GET /staff/auth/csrf` | Controlled pre-login or authenticated flow | Anti-CSRF token acquisition under the chosen strategy |
| `POST /staff/auth/login` | Public with login/origin/CSRF controls | Validate credentials and create a real session |
| `GET /staff/auth/me` | Authenticated staff | Identity, restaurant context, roles/permissions and safe expiry information |
| `POST /staff/auth/logout` | Authenticated, CSRF-protected | Revoke current session and clear cookie; documented idempotent expired-session handling |
| `POST /staff/auth/change-password` | Authenticated, CSRF-protected | Verify current password, update hash and revoke sessions |
| `GET /staff/workspaces/:workspace` | Matching workspace permission | Safe workspace context; rejects unauthorized role selection |
| `GET /admin/restaurant` | Admin permission | Real protected read of restaurant settings needed by the foundation |

Public restaurant lookup must not return private staff, internal configuration, or sensitive operational information. If the database is down, return a safe service-unavailable response rather than an invented successful configuration.

### Responses

Use a consistent success envelope with `success`, `data`, and `requestId`. Use a consistent error envelope with `success: false`, a stable `error.code`, a readable `error.message`, optional field errors, and `requestId`.

Document any no-content response, such as a 204 logout, as an explicit exception. Return only the fields the caller needs, never raw database rows containing hashes or secrets.

| Case | HTTP result | Example code/message |
| --- | --- | --- |
| Invalid fields or malformed request | 400 | `VALIDATION_ERROR` / “Please check the highlighted fields.” |
| Wrong login details | 401 | `INVALID_CREDENTIALS` / “The email or password is incorrect.” |
| Missing/expired/revoked session | 401 | `AUTH_REQUIRED` / “Please sign in to continue.” |
| Wrong permission | 403 | `FORBIDDEN` / “You do not have access to this workspace.” |
| Invalid origin/CSRF | 403 | Stable safe request-rejected error |
| Missing resource/route | 404 | Safe resource-not-found response |
| Conflicting provisioning operation | 409 | Explicit conflict without silently overwriting an account |
| Excess login attempts | 429 | `RATE_LIMITED` / “Too many attempts. Please try again later.” |
| Database unavailable | 503 | `SERVICE_UNAVAILABLE` / “The service is temporarily unavailable.” |
| Unexpected failure | 500 | Safe operation-specific message with request ID |

Generate or validate request IDs at the boundary. Authentication failure must not mask a database outage as a wrong password. A web-proxy failure must result in a visible service state, not a false login success.

## 13. Backend implementation conventions

Controllers parse validated input, call service functions, and form HTTP responses. Services contain business rules, database reads/writes, transactions, and future provider calls. Services accept explicit data and do not depend on HTTP request/response objects.

Apply the user's conventions consistently:

- Wrap controllers and service functions in try/catch.
- Add error logging in catch blocks and propagate appropriately.
- Log before and/or after service calls, with correlation across layers.
- Avoid repeatedly printing the same full stack trace while preserving useful operation context.
- Keep provider-specific logic in dedicated service files when integrations are introduced.
- Use one shared application error type and centralized safe HTTP error conversion.
- Validate body/query/path inputs and use parameterized ORM/database operations.
- Use readable spacing, clear names, and a blank line between distinct logical blocks or standalone calls.
- Do not send a response twice, swallow errors, or leave rejected promises unhandled.

Set body-size limits, graceful shutdown, database-client cleanup, process-level unexpected-error reporting, and deliberate trusted-proxy configuration. Avoid globally trusting arbitrary forwarded headers.

## 14. Frontend and wireframe deliverables

### Working routes and layouts

| Route/surface | Required Phase 1 behavior |
| --- | --- |
| Public/customer shell | Restaurant identity, responsive foundation and intentional setup state |
| `/staff/login` | Real form validation, loading, credential errors, service errors and successful login |
| `/staff` | Server-backed session check and allowed-workspace selector/redirect |
| `/staff/admin` | Protected admin shell with real identity/configuration context |
| `/staff/manager` | Protected manager shell with allowed navigation |
| `/staff/kitchen` | Protected touch-friendly kitchen shell |
| Password/account screen | Real change-password flow and session handling |
| Shared error routes/states | Unauthorized, forbidden, not found, service unavailable and expired session |

Direct navigation and refresh must enforce the same permissions as menu navigation. API reads for authenticated context must not be publicly cached across users. A failed protected read should not leave another user's content visible.

### Visual foundation

Define typography, spacing, semantic colors, buttons, form fields, cards, dialogs, tables, status labels, loading states, and error presentation. Provide keyboard focus, clear labels, readable contrast, and comfortable touch targets.

Review representative screens at approximately 390-pixel phone, 768-pixel tablet, and desktop widths. These are review targets, not an untested claim about every device. Keep the kitchen layout readable at a distance.

### Design contracts for later screens

| Audience | Wireframes to specify |
| --- | --- |
| Customer | Table/QR landing, join code, category/search menu, dish detail, cart, pending/rejected/approved tracking, bill request, payer bill, both payment choices, pending payment, receipt, expired visit |
| Manager | Pending review, approval/rejection reason, availability conflict, table/session overview, ready-to-serve queue, help/cancellation requests, checkout and payment exceptions |
| Kitchen | Queued/preparing/ready board, dish details/options/notes, repeated-order distinction, problem reporting, cancellation acknowledgement |
| Admin | Category/dish forms, published versus available controls, table/QR management, staff permissions, restaurant settings and report/refund boundaries |

For each wireframe record the audience, fields, allowed actions, loading/empty/error states, permission requirement, future API dependency, and owning implementation phase.

Use clearly labelled sample data in design documents or an isolated development preview. Live application shells must not display invented sales totals, actionable kitchen tickets, fake order confirmations, or fake payment success. The preview is a design aid, not evidence that the feature has been implemented.

## 15. Logging and diagnostics

Use structured logs with timestamp, level, request ID, method/path, response status, duration, service operation, and safe actor/resource identifiers where appropriate. Development output can use readable colors; stored/non-development logs should remain structured.

Redact passwords, cookies, Authorization headers, session and CSRF tokens, connection strings, join codes, provider secrets, and raw sensitive request bodies. Do not log entire authentication payloads. Audit records and diagnostic logs have different purposes: audit records identify sensitive business/account actions, while diagnostic logs explain technical failures.

Expose separate health meanings:

- **Liveness:** the API process can respond.
- **Readiness:** the API can access the intended database and required migrated schema within a bounded timeout.

A database outage should leave liveness available while readiness returns 503. Verify recovery after restoring the dependency. Health responses must not expose credentials, internal topology, or a stack trace.

The README should contain a short troubleshooting table for proxy connection refused, database not ready, missing migration, occupied port, invalid origin, missing cookie, expired session, and forbidden workspace.

## 16. Commands to implement and document

The following is the intended command interface. These commands are requirements for the upcoming repository; they are not executable project commands until the corresponding files/scripts have been created.

| Command/interface | Purpose |
| --- | --- |
| `npm install` | Generate a project lockfile during initial setup; prefer `npm ci` thereafter |
| `npm run dev` | Start local web and API development processes together |
| `npm run dev:web` / `npm run dev:api` | Start each local application separately for debugging |
| `npm run db:migrate` | Apply reviewed migrations to the configured local development database |
| `npm run db:seed:base` | Idempotent restaurant/role base setup |
| `npm run bootstrap:admin` | Secure first-admin setup with no committed default password |
| `npm run staff:provision` | Explicit development staff setup with chosen roles |
| `npm run staff:reset-password` | Audited controlled reset and session revocation |
| `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` | Run local quality gates |
| `bash scripts/verify.sh` | Verify test DB identity, run integration tests and quality gates locally |

Implement these as npm workspace scripts and document how to start/stop the local PostgreSQL service without affecting unrelated projects. The verification wrapper connects only to the separately provisioned test database and checks its actual identity and restricted role before any cleanup. Ensure bootstrap tools support secure interactive input rather than requiring a password in shell history.

Migrations in automated startup apply already-reviewed files; migration creation remains a deliberate development command. Database-reset commands belong in explicitly named test/local-reset procedures, not the standard start sequence.

## 17. Implementation work packages

### P1.1 — Requirements, boundaries and design decisions

**Tasks:** Extract confirmed requirements, preserve proposed defaults, define the role matrix and state boundaries, finalize Phase 1 scope, and record the route/API/response conventions.

**Outputs:** Decision register, scope checklist, role/permission map, initial route map, full-product state/ERD outline, wireframe inventory.

**Gate:** Every planned capability is identifiable as a real Phase 1 feature, a design-only artifact, or a later-phase feature. Online and counter payment remain in the release plan.

### P1.2 — Repository and toolchain

**Tasks:** Install/verify local Node.js and npm, recheck the folder/ports, initialize local Git, create npm workspaces, select maintained compatible versions, write lockfile/build/lint/format configuration, define environment validation, and create local startup scripts.

**Outputs:** Reproducible project skeleton and documented toolchain; selected dependency versions recorded.

**Gate:** Dependencies install and minimal web/API processes start directly in local VS Code terminals. Source ownership and file watching work on the mounted drive.

### P1.3 — Database and runtime connectivity

**Tasks:** Inspect available local PostgreSQL servers; provision dedicated development and test databases/roles safely, create six foundation tables through migrations, implement base seed and database services, add readiness/liveness, and configure the same-origin proxy.

**Outputs:** Schema/migrations/seeds, safe health endpoints, working frontend-origin-to-API-to-database path.

**Gate:** A clean isolated database migrates; readiness passes with the intended schema, fails safely without the dependency, and recovers. The browser origin reaches the API before auth UI is built.

### P1.4 — Backend request/error/logging foundation

**Tasks:** Add validated configuration, request IDs, body limits, schema validation, application errors, centralized responses, structured logging/redaction, audit service, trusted-origin/proxy policy and graceful shutdown.

**Outputs:** Shared request/error/response conventions used by real foundation endpoints.

**Gate:** Invalid input, unknown routes, database unavailability and unexpected failures yield documented safe responses and correlated logs.

### P1.5 — Staff identity and authorization

**Tasks:** Implement secure provisioning, password hashing, login/logout/me/password-change, session storage/expiry/revocation, CSRF protection, login throttling, current-role checks, and protected resource/workspace reads.

**Outputs:** Real database-backed staff identity and permission enforcement.

**Gate:** Valid and invalid flows pass integration checks; direct API requests cannot bypass role restrictions; revoked/disabled/expired access stops working.

### P1.6 — Frontend integration and visual foundation

**Tasks:** Build login/account screens, connect session context, implement authorized role selection and shells, handle loading/service/forbidden states, and establish reusable accessible UI components.

**Outputs:** Real sign-in-to-workspace experience and responsive public/staff layouts.

**Gate:** Login survives refresh, unauthorized direct navigation is denied, logout invalidates the session, and multi-role users only see permitted workspaces.

### P1.7 — Wireframes and future contracts

**Tasks:** Complete the cross-role screen designs, document future table/order/kitchen/billing/payment states, define planned endpoints separately from implemented endpoints, and map each screen to its phase.

**Outputs:** Reviewable wireframes, ERD/state outline and future API/event contracts.

**Gate:** The complete restaurant workflow is coherent, while sample screens are clearly separated from working functionality. Pending orders cannot be represented as kitchen-approved work.

### P1.8 — Verification, clean start and handoff

**Tasks:** Run meaningful tests and builds, rehearse setup with an isolated fresh test environment, verify restart persistence, review secret handling, record results, and finish the README and Phase 2 backlog.

**Outputs:** Test results, setup/troubleshooting guide, implementation summary and remaining limitations.

**Gate:** The documented setup reproduces the foundation without hidden shell steps; all critical acceptance checks below have evidence.

## 18. Test and acceptance matrix

Use service tests where business/security rules exist, database-backed HTTP integration tests for auth and migrations, and a small browser suite for real login/authorization behavior. Do not create a test for every static wireframe merely to increase test count.

| ID | Check | Required evidence |
| --- | --- | --- |
| T01 | Clean migrations | Six application tables and constraints created in an isolated test database |
| T02 | Safe repeated initialization | Base seeds/bootstrap do not duplicate records or overwrite credentials |
| T03 | Intended database | API connects to the development DB; test tooling verifies actual test database/role identity and rejects a development target even through an alternate hostname |
| T04 | Liveness/readiness distinction | Live responds when DB is down; ready returns safe 503 |
| T05 | Schema readiness | Missing required migration/schema is not reported healthy |
| T06 | Browser API path | Frontend-origin request reaches API; cookies/proxy headers work |
| T07 | Valid login | Real credential verification produces a usable session |
| T08 | Invalid credentials | Unknown user/wrong password/disabled account have a uniform safe login response |
| T09 | Protected API access | Anonymous request denied without leaking protected data |
| T10 | Role isolation | Manager/kitchen accounts cannot access admin configuration |
| T11 | Multi-role identity | Explicitly assigned roles work; arbitrary client role changes do not |
| T12 | Refresh/direct navigation | Protected page is reconstructed from a valid server session |
| T13 | Logout replay | Old session cookie fails after logout |
| T14 | Idle/absolute expiry | Backend rejects expired sessions, independent of UI timers |
| T15 | Account/permission change | Disablement and removed roles affect existing sessions |
| T16 | Password change/reset | Restricted forced-change access; atomic credential/session update; concurrent old-password login cannot create usable post-reset access |
| T17 | CSRF/origin/redirects | Invalid cross-origin/token writes and external redirect targets rejected |
| T18 | Login throttling | Repeated attempts return 429 under configured limits |
| T19 | Request validation | Malformed JSON, oversized payloads and invalid fields produce safe errors |
| T20 | Dependency failure UX | API/DB failure is shown as service unavailable, not wrong credentials |
| T21 | Sensitive data | No passwords, tokens or connection secrets in responses, logs or tracked examples |
| T22 | Persistence | Ordinary project restart preserves required database-backed state |
| T23 | Quality gates | Lint, type checks, meaningful tests and builds pass |
| T24 | Production-like smoke | Built frontend/API start with the documented routing/configuration |
| T25 | Responsive basics | Login and role layouts are usable at reviewed phone/tablet/desktop widths |
| T26 | Scope honesty | No unimplemented order/payment action displays a real-success result |

For account changes before an admin UI exists, integration tests can invoke the provisioning/service layer or controlled fixtures, then check the existing session over HTTP. Avoid shipping fake production mutation endpoints purely for tests.

Record actual commands/results during implementation. A checklist in this plan is not evidence that those tests have already passed.

## 19. Parallel implementation and dependencies

Work can overlap once the contracts and common setup exist:

- The backend stream develops database/authentication/services and HTTP contracts.
- The frontend stream develops the design system, wireframes and layout components against agreed DTOs.
- The integration stream verifies proxy/readiness/session behavior as soon as real endpoints exist.

Use a single owner for dependency versions, lockfile changes, shared contracts and migrations at any moment. Parallel work should have explicit file ownership to avoid conflicting edits.

The critical dependency sequence is: runtime/configuration, then database/proxy readiness, then backend authentication, then connected frontend sessions, then end-to-end verification. Wireframe design can run alongside that sequence.

## 20. Documentation and handoff contents

Phase 1 should leave the following reviewable outputs:

| Deliverable | Contents |
| --- | --- |
| `README.md` | Prerequisites, commands, ports/URLs, configuration, migrations, staff bootstrap, troubleshooting |
| `docs/architecture-decisions.md` | Confirmed requirements, adopted defaults, technical choices and rationale |
| `docs/api-contract.md` | Working Phase 1 endpoints, envelopes, errors and auth requirements |
| `docs/phase-1-wireframes.md` | Cross-role screen designs and state/phase mappings |
| `docs/domain-model.md` | Current six-table schema plus separately labelled future ERD/state concepts |
| `docs/phase-1-validation.md` | Actual verification commands/results, known limits and completion checklist |
| Application/configuration files | Running frontend/API, database migrations, scripts, shared contracts and tests |

The handoff report must identify what actually works, how to start it, which gates passed, and what remains for Phase 2. Do not describe a wireframe as a completed business feature.

## 21. Timing and unresolved inputs

Initial engineering allowance: roughly 5–8 focused working days for the foundation, authentication, wireframes and verification by one developer, with substantial variation from existing reusable code and environment issues. This is a planning estimate, not a delivery promise. Re-estimate after local Node/PostgreSQL setup.

The following can use explicit provisional values during Phase 1: restaurant name/logo, currency/time zone, visual theme and session-timeout values. Do not invent a real menu or tax rate. Merchant accounts, payment keys, full dish content, hosting purchases, QR printing and kitchen hardware are later dependencies.

Concrete preflight risks are installing a maintained Node.js runtime, safely identifying/provisioning local PostgreSQL without disturbing other databases, dependency/package download access, mounted-drive file watching/permissions, proxy cookie behavior and port conflicts. Resolve them early; none requires changing the agreed one-restaurant/both-payment product scope.

## 22. Definition of Phase 1 complete

- [ ] The project runs natively from the specified E-commerce folder using local Node.js/npm commands, without Docker.
- [ ] Runtime/dependencies are pinned and reproducible.
- [ ] Local PostgreSQL development and test databases use isolated roles and are not shared with another project.
- [ ] Initial migrations and safe initialization work.
- [ ] Frontend-origin requests reach the API and intended database.
- [ ] Liveness/readiness report the correct condition.
- [ ] Staff login/logout/current-user/password change work with real database state.
- [ ] Sessions expire and revoke correctly.
- [ ] Backend permissions protect resources and role workspaces.
- [ ] Customer/staff layouts and relevant failure states are usable.
- [ ] Cross-role restaurant wireframes and future contracts are documented.
- [ ] Request validation, safe errors, correlated logs and secret redaction work.
- [ ] Meaningful tests, type checks, lint and builds pass.
- [ ] A clean-start rehearsal and production-like smoke check have recorded results.
- [ ] The README and Phase 2 backlog are ready.

After this gate, Phase 2 implements real admin menu/category/dish/availability management and physical tables/QR/session foundations. Continue building and testing the restaurant application locally through the feature phases; add Docker packaging only after the application is locally working and its relevant tests pass. Online payment remains a required first-release feature, implemented in its dedicated later phase.

## Technical references

1. [Node.js release support](https://nodejs.org/en/about/previous-releases).
2. [Next.js installation and requirements](https://nextjs.org/docs/app/getting-started/installation).
3. [Express 5 requirements](https://expressjs.com/en/guide/migrating-5.html).
4. [Prisma 7 system requirements](https://www.prisma.io/docs/orm/v7/reference/system-requirements) and [release status](https://www.prisma.io/docs/orm/release-status).
5. [PostgreSQL role and database management](https://www.postgresql.org/docs/current/user-manag.html).
6. [OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
7. [OWASP session management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
8. [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

Product choices, implementation tasks, estimates and acceptance targets are project recommendations. Platform-specific references were checked during planning and should be rechecked when exact dependency versions are installed.

