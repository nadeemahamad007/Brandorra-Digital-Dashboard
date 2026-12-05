# Brandorra Digital Dashboard

Responsive React + Vite dashboard prototype and a separate Express/PostgreSQL API foundation.

## Frontend (existing Phase 1 prototype)
From the project root:

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal, usually `http://localhost:5173`.

## Backend API foundation
Open a second terminal:

```bash
cd server
npm install
```

Copy `server/.env.example` to `server/.env`, then set your local PostgreSQL password and confirm the database connection settings. Never commit or share `server/.env`.

Start the API:

```bash
npm run dev
```

Test:
- `http://localhost:4000/api/health`
- `http://localhost:4000/api/health/db`

The database health endpoint should return `connected` and the database name if configuration is correct. Do not share screenshots that reveal your password.

## Documentation
- `docs/PROJECT_STATUS.md` — phase status, decisions, architecture, and next steps.
- `docs/DATABASE_VERIFICATION.md` — schema details verified from pgAdmin screenshots and items still to verify.
- `server/README.md` — backend setup and endpoint notes.

## Important status
The API currently provides health checks only. It does not yet provide CRUD endpoints, authentication, password hashing, RBAC enforcement, or persistent candidate/resume workflows. Those are subsequent implementation tasks. The React UI still uses prototype/sample data until API integration is implemented.
