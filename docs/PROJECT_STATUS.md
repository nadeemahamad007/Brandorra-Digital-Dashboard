# Brandorra Digital Dashboard — Project Status

**Last updated:** 2026-10-29  
**Current stage:** Phase 2 schema verification / Phase 3 backend foundation

## Project scope
A responsive internal operations dashboard for Brandorra Digital. The approved React + Vite prototype includes dashboard overview, clients and retainers, projects and campaigns, content calendar, employees, payroll, attendance and leave, recruitment and resumes, influencers, reports, and settings/access.

## Phase tracking

### Phase 1 — Interactive frontend prototype
- Status: Existing v6 prototype supplied by project owner; preserve its approved layout, brand logo, banner, and recruitment interactions.
- Confirmed in source README: React + Vite frontend with illustrative sample data and session-only candidate interactions.
- Prototype limitation: candidate records are not persisted; resume files are not uploaded to a server; automatic resume parsing and live job-board ingestion are not implemented.

### Phase 2 — Database schema
- Database name observed in pgAdmin: `brandorra_db`.
- Six role records verified: `owner`, `finance`, `payroll`, `hr`, `manager`, `employee`.
- `permissions` contains 30 permission records.
- Role-to-permission mappings exist; the reviewed query showed 30 owner permissions, 6 finance, 9 payroll, 13 HR, 12 manager, and 4 employee mappings.
- `app_users` currently has 0 rows; `user_roles` currently has 0 rows; `roles` has 6 rows at the time of the screenshot.
- `app_users.user_id` is a `bigint` identity column generated ALWAYS.
- `app_users.email` has a UNIQUE constraint; `user_id` is the primary key; `department_id` references `departments`.
- `user_roles` has composite primary key `(user_id, role_id)`, foreign keys to `app_users` and `roles`, and an optional `assigned_by` foreign key to `app_users`.
- `audit_logs` structure observed: `audit_log_id`, `actor_user_id`, `action`, `entity_type`, `entity_id`, `details` (jsonb), `occurred_at` (timestamp with time zone), `ip_address` (inet), `request_id`. Its `occurred_at` default is `now()`, and its primary key is `audit_log_id`.
- Audit log row count observed: 0 at the time of the query.
- Important: full schema export and table-by-table documentation are still required before claiming Phase 2 is complete.

### Phase 3 — Backend and persistence
- Added a separate Express API scaffold under `server/`.
- Added `GET /api/health` and `GET /api/health/db`.
- PostgreSQL credentials are read from environment variables; no secrets are committed.
- Not yet run against the user's local database. No CRUD endpoints, authentication, or RBAC enforcement have been implemented in this scaffold.

### Phase 4 — Security and production readiness
- Pending: authentication, secure password hashing, server-side RBAC, sensitive data access restrictions, import/export authorization, audit event writing, resume storage controls, backup/restore, and security QA.

## Architecture direction
React + Vite frontend -> Express REST API -> PostgreSQL (`brandorra_db`). The browser must not connect directly to PostgreSQL. Secrets belong in server environment configuration, not in React source code.

## Decisions and safeguards
- Preserve the approved Phase 1 layout and existing recruitment behavior.
- Do not run destructive schema changes without a reviewed migration and backup.
- Do not insert an owner user until the authentication/password-hashing approach is selected and verified.
- Never store a plaintext password in `password_hash`.
- Treat screenshots and query results as evidence only for the objects and moment they show; verify remaining schema directly before final documentation.

## Next steps
1. Configure `server/.env` locally using `.env.example` without sharing the password.
2. Install backend dependencies and start the API.
3. Verify both health endpoints and the database connection.
4. Export/document all existing table definitions and constraints.
5. Select and implement password hashing/authentication before creating the first owner account.
6. Add CRUD endpoints incrementally, beginning with a low-risk module and tests, then connect React screens.
