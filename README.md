# Restaurant QR ordering

Restaurant staff and admin accounts, with a React and TypeScript staff workspace and a PostgreSQL API.

## Run locally

Use Node.js 24+ and PostgreSQL. Set up the API and first admin using the [backend instructions](backend/README.md), then start both apps in separate terminals:

```sh
cd backend
npm ci
# Configure .env, migrate, and bootstrap the first admin as documented.
npm run dev
```

```sh
cd frontend
npm ci
npm run dev
```

Open **http://localhost:5173**. The frontend proxies `/api` to the backend on port 3000. Open `/setup` and paste the bootstrap token to set the first admin password, then sign in.

See the [frontend guide](frontend/README.md) for screens, configuration, production hosting, and browser tests.
