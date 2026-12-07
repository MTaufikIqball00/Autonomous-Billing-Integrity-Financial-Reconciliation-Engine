-- =============================================================================
-- Migration 0004: Verified FX Rates & Dual-Approval Finding Matrix
-- =============================================================================

CREATE TABLE IF NOT EXISTS verified_fx_rates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    base_currency VARCHAR(8) NOT NULL,
    quote_currency VARCHAR(8) NOT NULL,
    rate NUMERIC(20,6) NOT NULL CHECK (rate > 0),
    effective_date DATE NOT NULL,
    source VARCHAR(128) NOT NULL,
    reference_note TEXT,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(base_currency, quote_currency, effective_date),
    CHECK (UPPER(base_currency) <> UPPER(quote_currency))
);

CREATE INDEX IF NOT EXISTS idx_verified_fx_lookup
    ON verified_fx_rates(base_currency, quote_currency, effective_date);

CREATE TABLE IF NOT EXISTS finding_approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    finding_id UUID NOT NULL REFERENCES anomaly_findings(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES users(id),
    decision VARCHAR(32) NOT NULL,
    notes TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(finding_id, reviewer_id)
);

CREATE INDEX IF NOT EXISTS idx_finding_approvals_finding ON finding_approvals(finding_id);

INSERT INTO system_settings (setting_key, setting_value, description)
VALUES (
    'approval_matrix',
    '{"require_dual_approval_for_critical": true, "dual_approval_variance_threshold": "5000", "required_distinct_approvers": 2}'::jsonb,
    'Dual-approval governance rules for critical findings or high-value financial variances'
)
ON CONFLICT (setting_key) DO NOTHING;
