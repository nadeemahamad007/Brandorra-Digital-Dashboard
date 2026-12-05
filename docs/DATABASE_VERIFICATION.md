# Database Verification Notes

These notes reflect the pgAdmin screenshots and query results shared during development on 2026-10-28. They are not a substitute for a full database schema export.

## Verified objects and results

### `roles`
Six rows were returned:
- `owner` — Owner and super administrator
- `finance` — Authorized finance operations
- `payroll` — Authorized payroll operations
- `hr` — Human resources and recruitment
- `manager` — Department-level management
- `employee` — Standard employee access

### `permissions`
A query returned 30 permission rows. Visible examples include `dashboard.view`, `clients.view`, `clients.create`, `clients.edit`, `clients.delete`, `finance.view`, `payroll.view`, `payroll.manage`, `payroll.own_payslip`, `users.manage`, `roles.manage`, `audit_logs.view`, `csv.import`, and `csv.export`.

### Role permission counts
The query output showed:

| Role | Permission mappings |
|---|---:|
| owner | 30 |
| finance | 6 |
| payroll | 9 |
| hr | 13 |
| manager | 12 |
| employee | 4 |

These are counts from the supplied database at query time, not a policy audit. Confirm that each mapping matches the owner's approved access rules before production.

### `app_users`
Columns observed: `user_id bigint NOT NULL` (identity `GENERATED ALWAYS`), `department_id bigint NULL`, `full_name character varying NOT NULL`, `email character varying NOT NULL`, `password_hash text NOT NULL`, `is_active boolean NOT NULL DEFAULT true`, `last_login_at timestamp with time zone NULL`, `created_at timestamp with time zone NOT NULL DEFAULT now()`, `updated_at timestamp with time zone NOT NULL DEFAULT now()`.

Constraints verified: primary key on `user_id`, unique constraint on `email`, foreign key `department_id` to `departments(department_id)`. User count was 0 in the query screenshot.

### `user_roles`
Columns observed: `user_id bigint NOT NULL`, `role_id bigint NOT NULL`, `assigned_at timestamp with time zone NOT NULL`, `assigned_by bigint NULL`.

Constraints verified: composite primary key `(user_id, role_id)`; `user_id` references `app_users(user_id)` with `ON DELETE CASCADE`; `role_id` references `roles(role_id)` with `ON DELETE RESTRICT`; `assigned_by` references `app_users(user_id)` with `ON DELETE SET NULL`. Role assignment count was 0 in the query screenshot.

### `audit_logs`
Columns observed: `audit_log_id bigint NOT NULL`, `actor_user_id bigint NULL`, `action character varying(80) NOT NULL`, `entity_type character varying(100) NOT NULL`, `entity_id character varying(100) NULL`, `details jsonb NULL`, `occurred_at timestamp with time zone NOT NULL DEFAULT now()`, `ip_address inet NULL`, `request_id character varying(100) NULL`.

Primary key on `audit_log_id` verified. Indexes shown included the primary-key index and indexes on `actor_user_id` and `occurred_at`. Audit row count was 0 in the query screenshot.

## Still to verify
- Complete list of all public tables and their columns.
- All foreign keys, unique/check constraints, indexes, defaults, triggers, and sequences.
- Whether `updated_at` is automatically maintained by triggers; earlier query results were truncated and require a focused check.
- Existing views, functions, and any RLS policies.
- Whether `departments` and other referenced tables match the intended business model.
- Approved RBAC policy, especially financial reports, payroll, employee self-service, manager department scope, and CSV import/export.
