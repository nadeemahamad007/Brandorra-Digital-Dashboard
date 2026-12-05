BEGIN;

-- 1. Organisation-wide optional PF policy.
CREATE TABLE payroll_pf_policy (
    policy_id SMALLINT PRIMARY KEY DEFAULT 1
        CHECK (policy_id = 1),

    voluntary_pf_enabled BOOLEAN NOT NULL DEFAULT FALSE,

    default_employee_rate NUMERIC(5,2)
        CHECK (default_employee_rate IS NULL OR
               default_employee_rate BETWEEN 0 AND 100),

    default_employer_rate NUMERIC(5,2)
        CHECK (default_employer_rate IS NULL OR
               default_employer_rate BETWEEN 0 AND 100),

    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,

    configured_by BIGINT NOT NULL
        REFERENCES app_users(user_id) ON DELETE RESTRICT,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Require the permanent Primary Owner account before creating defaults.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM app_users
        WHERE user_id = 2
          AND LOWER(TRIM(email)) = 'digitalbrandorra@gmail.com'
          AND is_active = TRUE
    ) THEN
        RAISE EXCEPTION 'Migration 014 stopped: permanent Primary Owner account was not verified.';
    END IF;
END;
$$;

-- Default policy: voluntary PF is disabled.
INSERT INTO payroll_pf_policy (
    policy_id,
    voluntary_pf_enabled,
    configured_by
)
VALUES (1, FALSE, 2)
ON CONFLICT (policy_id) DO NOTHING;

-- 2. Employee-level voluntary PF preferences.
CREATE TABLE employee_pf_settings (
    employee_id BIGINT PRIMARY KEY
        REFERENCES employees(employee_id) ON DELETE RESTRICT,

    voluntary_pf_enabled BOOLEAN NOT NULL DEFAULT FALSE,

    employee_contribution_rate NUMERIC(5,2)
        CHECK (employee_contribution_rate IS NULL OR
               employee_contribution_rate BETWEEN 0 AND 100),

    employer_contribution_rate NUMERIC(5,2)
        CHECK (employer_contribution_rate IS NULL OR
               employer_contribution_rate BETWEEN 0 AND 100),

    effective_from DATE NOT NULL DEFAULT CURRENT_DATE,

    configured_by BIGINT NOT NULL
        REFERENCES app_users(user_id) ON DELETE RESTRICT,

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. PF configuration audit history.
CREATE TABLE payroll_pf_audit_log (
    audit_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,

    entity_type VARCHAR(30) NOT NULL
        CHECK (entity_type IN ('organisation', 'employee')),

    entity_id BIGINT NOT NULL,

    action VARCHAR(20) NOT NULL
        CHECK (action IN ('created', 'updated')),

    old_values JSONB,
    new_values JSONB NOT NULL,

    changed_by BIGINT NOT NULL
        REFERENCES app_users(user_id) ON DELETE RESTRICT,

    changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payroll_pf_audit_changed_at
ON payroll_pf_audit_log(changed_at DESC);

CREATE INDEX idx_payroll_pf_audit_entity
ON payroll_pf_audit_log(entity_type, entity_id);

COMMIT;
