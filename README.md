# Restaurant Ordering

Local-first restaurant ordering application. Phase 1 starts with the backend foundation; frontend, database migrations, staff authentication and ordering features follow.

## Requirements

- Ubuntu with Node.js 24 and npm (nvm is already installed at ~/.nvm on this PC).
- PostgreSQL for database integration later; do not point the application to another project's database.

## Run the backend locally

```bash
cd /run/media/kushal/DATA/Projects/E-commerce
source ~/.nvm/nvm.sh
nvm use
npm ci
cp apps/api/.env.example apps/api/.env
npm run dev:api
```

Open `http://localhost:4105/api/v1` and `http://localhost:4105/api/v1/health/live`.

When no project database is configured, `/api/v1/health/ready` deliberately returns HTTP 503. This is not an error in API startup: readiness only passes when a project-specific PostgreSQL connection is configured and available. Database tables and auth are not yet implemented.

## Checks

```bash
npm run typecheck
npm test
npm run build
```

## Plans

- `docs/RESTAURANT_ORDERING_IMPLEMENTATION_PLAN.md`
- `docs/PHASE_1_IMPLEMENTATION_PLAN.md`

Develop locally first. Dockerization comes after the working application is tested.
