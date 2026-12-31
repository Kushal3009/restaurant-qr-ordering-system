# Restaurant staff workspace

A React and TypeScript frontend for the existing admin and staff APIs. The interface uses a green and cream palette, clear text actions, large touch targets, and responsive layouts for restaurant desktops, tablets, and phones.

## Start

Requires Node.js 24+. Start and configure the API using the [backend guide](../backend/README.md). Then:

```sh
npm ci
npm run dev
```

Open http://localhost:5173. The Vite development server proxies `/api` to http://localhost:3000. To change the backend address, copy `.env.example` to `.env` and set `API_PROXY_TARGET`. Sign in using an activated staff account. To activate the first admin, open `/setup` and paste the bootstrap command's access token.

## Available screens

- `/login`: sign-in, password visibility control, and links to account setup/recovery.
- `/setup`: set an initial password or recover an account with an admin-provided token. Invitations link here with `#token=…` so the token is not sent in the URL to the frontend server. Links expire according to the API configuration.
- `/`: personal greeting, real account totals and newest team members for admins. Other staff see their assigned workspace areas and which operational modules are coming later.
- `/team`: admin-only account search, status filters, pagination, account creation, multiple roles, detail editing, deactivation/reactivation, and setup/recovery links.
- `/roles`: admin-only permission settings for Manager and Kitchen. Admin permissions are read-only. Permission drafts remain when switching screens and roles; save applies only the selected role.
- `/profile`: personal details, password changes, and sign-out.
- `/menu-settings`: admin-only menu planning with categories, dishes, prices in ₹, food preferences, availability, search, and filters. **Save draft** stores this account's menu in this browser only. Drafts are not shared with staff, customers, or other devices; publishing requires the future menu backend.

Menu settings loads ten categories through `GET /api/admin/menu/categories` and twenty sample dishes through `GET /api/admin/menu/items`. Run the backend's `npm run db:migrate` to seed them. Sample dishes have INR prices, descriptions, food preferences, and availability; review sample prices before real service. Database records merge with existing browser drafts without replacing custom categories, dishes, prices, or assignments. Saved removals stay excluded from that browser draft. Category and dish edits still save only to the browser; menu editing APIs remain future work. **Categories → Add default categories** can restore removed default categories.

The profile and permission screens stay mounted while switching between workspace pages to preserve drafts. Closing the browser loses unsaved drafts; these screens warn before leaving if changes are unsaved. The staff editor prompts before discarding edits. Copy or save setup/recovery links before dismissing them; raw links are never stored by the frontend.

Session tokens are held in this tab's `sessionStorage`, so refreshing the page keeps the session. Closing the tab clears it. They are never put in URLs or `localStorage`. Sign-out revokes the current server session, while password changes revoke all sessions. The UI reloads the current profile when focused, every 60 seconds while visible, and after self/permission updates; API authorization remains authoritative on every request. Network errors offer retry without automatically repeating mutations. This initial release uses the backend's manual sharing flow for access links; it does not send emails.

Live menu publishing, orders, kitchen operations, guest requests, and billing screens are future modules. No fabricated order counts are shown.

## Verify

```sh
npm run build
npx playwright install chromium
npm test
```

The Playwright suite runs the real Express API against a temporary, isolated PostgreSQL instance, then tests the UI in desktop Chrome and a mobile Chromium viewport. It covers sign-in feedback, real account creation and onboarding, permission boundaries, recovery, account deactivation, last-admin protection, drafts, search/filtering/pagination, network retry, password changes, session revocation, and layout overflow. It also runs axe accessibility checks on sign-in, overview, team, and permission screens. It captures desktop/mobile screenshots under `test-results/`. There is no mock API and it never reads the development database URL.

The suite requires PostgreSQL server binaries (`pg_config`, `initdb`, `pg_ctl`) and a regular non-root user. Ports 5173 and 3310 must be free. It refuses to reuse existing servers to avoid touching a development database. The test API creates disposable example accounts and removes the database when finished.

If your development frontend is already running, use a separate test port, for example `UI_TEST_PORT=5176 npm test`. The navigation test also checks menu draft creation, availability filtering, accessibility, and persistence after a refresh.

## Production hosting

```sh
npm run build
```

Serve `dist/` over HTTPS. Configure the host to send `/api/*` to the backend and fall back to `index.html` for frontend routes, including `/login`, `/setup`, `/team`, `/roles`, and `/profile`. Keep the frontend and API on the same origin. The Vite development proxy is not included in the production bundle. `npm run preview` previews the static build only and does not provide the API proxy.

DM Sans, Manrope, icons, and decorative restaurant illustrations are bundled locally. The interface does not require external fonts, stock images, or an internet connection when the API is available on the restaurant network.
