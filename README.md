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
- `docs/PROJECT_STATUS.md` â€” phase status, decisions, architecture, and next steps.
- `docs/DATABASE_VERIFICATION.md` â€” schema details verified from pgAdmin screenshots and items still to verify.
- `server/README.md` â€” backend setup and endpoint notes.

## Important status
The API currently provides health checks only. It does not yet provide CRUD endpoints, authentication, password hashing, RBAC enforcement, or persistent candidate/resume workflows. Those are subsequent implementation tasks. The React UI still uses prototype/sample data until API integration is implemented.

## Release Changelog — 2026-12-11 06:51 IST

### Modified & Replaced Files (vs. commit c84af29)
- `index.html`, `public/brandorra-favicon.png` (replaced `brandorra-favicon.jpeg`): Updated branding assets and page title/favicon.
- `src/main.jsx`, `src/styles.css`, `src/services/api.js`: Expanded Payroll UI (owner workflow controls, opt-in deduction toggles defaulting to unticked/0, self-service payslip PDF downloads), notifications, IFSC lookup, and Owner Console integration.
- `server/index.js`, `server/payroll.routes.js`, `server/attendance.routes.js`, `server/leave.routes.js`, `server/package.json`, `server/package-lock.json`: Added `pdfkit` branded A4 payslip generation, payroll workflow/self-service endpoints, attendance/leave updates, and new route registrations.

### New Files Added
- **Frontend:** `src/owner-console.jsx`, `src/assets/brandorra-logo.png`, `src/assets/brandorra-logo-circle.png`
- **Backend Routes & Services:** `server/owner.routes.js`, `server/notifications.js`, `server/notifications.routes.js`, `server/ifsc.routes.js`
- **Database Migrations & Scripts (016–021):** `server/migrations/016_payroll_self_service_permission.sql` through `021_owner_console.sql`, `server/apply-migration-016.js` through `021.js`, `server/seed-payroll-profile-data.mjs`, `server/seed-payroll-test-data.mjs`