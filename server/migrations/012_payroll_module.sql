BEGIN;

-- 1. Employee salary structures
CREATE TABLE IF NOT EXISTS salary_structures (
    salary_structure_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES employees(employee_id) ON DELETE RESTRICT,
    currency CHAR(3) NOT NULL DEFAULT 'INR',
    basic_salary NUMERIC(14,2) NOT NULL CHECK (basic_salary >= 0),
    hra NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (hra >= 0),
    other_earnings JSONB NOT NULL DEFAULT '[]'::jsonb,
    recurring_deductions JSONB NOT NULL DEFAULT '[]'::jsonb,
    effective_from DATE NOT NULL,
    effective_to DATE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (effective_to IS NULL OR effective_to >= effective_from),
    CHECK (jsonb_typeof(other_earnings) = 'array'),
    CHECK (jsonb_typeof(recurring_deductions) = 'array')
);

CREATE INDEX IF NOT EXISTS idx_salary_structures_employee
ON salary_structures(employee_id, effective_from DESC);

-- 2. Owner-configurable leave policies
CREATE TABLE IF NOT EXISTS leave_policies (
    leave_policy_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    leave_type VARCHAR(100) NOT NULL UNIQUE,
    annual_entitlement NUMERIC(6,2) NOT NULL DEFAULT 0
        CHECK (annual_entitlement >= 0),
    is_paid BOOLEAN NOT NULL DEFAULT TRUE,
    carry_forward_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    max_carry_forward NUMERIC(6,2) NOT NULL DEFAULT 0
        CHECK (max_carry_forward >= 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
    updated_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO leave_policies (leave_type, annual_entitlement, is_paid)
VALUES
    ('Casual Leave', 12, TRUE),
    ('Emergency Leave', 12, TRUE)
ON CONFLICT (leave_type) DO NOTHING;

-- 3. Employee leave balances
CREATE TABLE IF NOT EXISTS employee_leave_balances (
    leave_balance_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES employees(employee_id) ON DELETE RESTRICT,
    leave_policy_id BIGINT NOT NULL REFERENCES leave_policies(leave_policy_id) ON DELETE RESTRICT,
    leave_year INTEGER NOT NULL,
    opening_balance NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (opening_balance >= 0),
    accrued_days NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (accrued_days >= 0),
    used_days NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (used_days >= 0),
    adjusted_days NUMERIC(7,2) NOT NULL DEFAULT 0,
    updated_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (employee_id, leave_policy_id, leave_year)
);

CREATE INDEX IF NOT EXISTS idx_employee_leave_balances_employee
ON employee_leave_balances(employee_id, leave_year);

-- 4. Leave balance adjustment history
CREATE TABLE IF NOT EXISTS leave_balance_adjustments (
    adjustment_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    leave_balance_id BIGINT NOT NULL REFERENCES employee_leave_balances(leave_balance_id) ON DELETE RESTRICT,
    adjustment_days NUMERIC(7,2) NOT NULL CHECK (adjustment_days <> 0),
    reason TEXT NOT NULL,
    adjusted_by BIGINT NOT NULL REFERENCES app_users(user_id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Payroll approval workflow
CREATE TABLE IF NOT EXISTS payroll_approvals (
    payroll_approval_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    payroll_id BIGINT NOT NULL UNIQUE REFERENCES payroll_records(payroll_id) ON DELETE RESTRICT,
    workflow_status VARCHAR(20) NOT NULL DEFAULT 'draft'
        CHECK (workflow_status IN ('draft', 'submitted', 'approved', 'rejected')),
    submitted_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
    submitted_at TIMESTAMPTZ,
    reviewed_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    reviewer_comments TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Payroll earnings and deductions breakdown
CREATE TABLE IF NOT EXISTS payroll_line_items (
    payroll_line_item_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    payroll_id BIGINT NOT NULL REFERENCES payroll_records(payroll_id) ON DELETE RESTRICT,
    component_type VARCHAR(20) NOT NULL
        CHECK (component_type IN ('earning', 'deduction', 'employer_contribution')),
    component_name VARCHAR(120) NOT NULL,
    amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payroll_line_items_payroll
ON payroll_line_items(payroll_id);

-- 7. Salary advance requests
CREATE TABLE IF NOT EXISTS salary_advances (
    advance_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_id BIGINT NOT NULL REFERENCES employees(employee_id) ON DELETE RESTRICT,
    requested_amount NUMERIC(14,2) NOT NULL CHECK (requested_amount > 0),
    approved_amount NUMERIC(14,2) CHECK (approved_amount IS NULL OR approved_amount > 0),
    recovery_amount_per_month NUMERIC(14,2)
        CHECK (recovery_amount_per_month IS NULL OR recovery_amount_per_month > 0),
    recovered_amount NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (recovered_amount >= 0),
    request_reason TEXT,
    request_status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (request_status IN ('pending', 'approved', 'rejected', 'repaid', 'cancelled')),
    reviewed_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    reviewer_comments TEXT,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (approved_amount IS NULL OR recovered_amount <= approved_amount)
);

CREATE INDEX IF NOT EXISTS idx_salary_advances_employee
ON salary_advances(employee_id, request_status);

-- 8. Payroll payment details
CREATE TABLE IF NOT EXISTS payroll_payments (
    payroll_payment_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    payroll_id BIGINT NOT NULL UNIQUE REFERENCES payroll_records(payroll_id) ON DELETE RESTRICT,
    payment_method VARCHAR(50),
    transaction_reference VARCHAR(150),
    payment_notes TEXT,
    recorded_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Payslip version and generation history
CREATE TABLE IF NOT EXISTS payslip_versions (
    payslip_version_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    payroll_id BIGINT NOT NULL REFERENCES payroll_records(payroll_id) ON DELETE RESTRICT,
    payslip_number VARCHAR(100) NOT NULL UNIQUE,
    version_number INTEGER NOT NULL DEFAULT 1 CHECK (version_number > 0),
    generated_by BIGINT REFERENCES app_users(user_id) ON DELETE SET NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (payroll_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_payslip_versions_payroll
ON payslip_versions(payroll_id, version_number DESC);

COMMIT;
