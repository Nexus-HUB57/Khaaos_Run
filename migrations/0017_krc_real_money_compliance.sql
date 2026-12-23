-- Saldo real -> KRC com compliance. Esta migration, sozinha, NÃO liga
-- cobrança: checkout live continua desligado por flags e exige conta/
-- credenciais do titular, provedor KYC, termos aprovados e limites.
-- Sem CPF/documento/data de nascimento: só resultado KYC + hash da referência.

CREATE TABLE IF NOT EXISTS payment_compliance_profiles (
  user_id TEXT PRIMARY KEY,
  country_code TEXT,
  age_verified_at TIMESTAMP,
  identity_status TEXT NOT NULL DEFAULT 'unverified',
  identity_provider TEXT,
  identity_reference_hash TEXT,
  aml_risk_level TEXT NOT NULL DEFAULT 'medium',
  terms_version TEXT,
  terms_accepted_at TIMESTAMP,
  purchase_blocked_until TIMESTAMP,
  block_reason_code TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT payment_compliance_country_valid CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$'),
  CONSTRAINT payment_compliance_identity_status_valid CHECK (identity_status IN ('unverified', 'pending', 'verified', 'rejected', 'blocked')),
  CONSTRAINT payment_compliance_identity_hash_valid CHECK (identity_reference_hash IS NULL OR length(identity_reference_hash) = 64),
  CONSTRAINT payment_compliance_aml_risk_valid CHECK (aml_risk_level IN ('low', 'medium', 'high', 'blocked'))
);
--> statement-breakpoint
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS stripe_payment_intent_id TEXT;
--> statement-breakpoint
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS livemode BOOLEAN NOT NULL DEFAULT FALSE;
--> statement-breakpoint
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS refunded_brl_minor NUMERIC(12, 0) NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE payment_orders ADD COLUMN IF NOT EXISTS reversed_krc_minor_units NUMERIC(20, 0) NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE payment_orders DROP CONSTRAINT IF EXISTS payment_orders_status_valid;
--> statement-breakpoint
ALTER TABLE payment_orders ADD CONSTRAINT payment_orders_status_valid
  CHECK (status IN ('created', 'pending', 'fulfilled', 'failed', 'expired', 'rejected', 'partially_refunded', 'refunded', 'disputed'));
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS payment_orders_stripe_payment_intent_unique
  ON payment_orders (stripe_payment_intent_id);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS payment_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL,
  provider_event_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  amount_brl_minor NUMERIC(12, 0) NOT NULL DEFAULT 0,
  krc_minor_units NUMERIC(20, 0) NOT NULL DEFAULT 0,
  receivable_krc_minor_units NUMERIC(20, 0) NOT NULL DEFAULT 0,
  status TEXT NOT NULL,
  operation_id UUID,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT payment_adjustments_kind_valid CHECK (kind IN ('refund', 'dispute_created', 'dispute_won', 'dispute_lost')),
  CONSTRAINT payment_adjustments_status_valid CHECK (status IN ('applied', 'manual_review', 'ignored')),
  CONSTRAINT payment_adjustments_amounts_nonnegative CHECK (amount_brl_minor >= 0 AND krc_minor_units >= 0 AND receivable_krc_minor_units >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS payment_adjustments_provider_event_unique
  ON payment_adjustments (provider_event_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS payment_adjustments_order_idx
  ON payment_adjustments (order_id, created_at);
--> statement-breakpoint
ALTER TABLE economy_ledger_entries DROP CONSTRAINT IF EXISTS economy_ledger_account_valid;
--> statement-breakpoint
ALTER TABLE economy_ledger_entries ADD CONSTRAINT economy_ledger_account_valid
  CHECK (account_code IN ('wallet.weapons', 'wallet.bonus', 'wallet.fbm', 'external.deposit', 'system.loan_receivable', 'system.loan_interest_income', 'system.item_sales', 'system.item_repairs', 'system.armorer_fees', 'system.salary_expense', 'system.2pc_escrow', 'system.payment_receivable', 'equity.opening_balance', 'treasury.match_rewards', 'payout.in_transit'));
