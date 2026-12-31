-- =============================================================================
-- Apna Bazaar — Phase 2B-1: Customer ID + PIN Authentication Foundation
-- =============================================================================
-- Strictly additive migration (Option B — App-Managed Customer Auth).
-- Does NOT modify, delete, or migrate any existing users, customer_profiles,
-- addresses, orders, lists, auth.users, or retailer/admin tables.
-- =============================================================================

-- CreateEnum
CREATE TYPE "CustomerTokenPurpose" AS ENUM ('email_verify', 'pin_reset');

-- CreateTable
CREATE TABLE "customer_credentials" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "customer_profile_id" UUID NOT NULL,
    "pin_hash" TEXT NOT NULL,
    "pin_algorithm" TEXT NOT NULL DEFAULT 'argon2id',
    "pin_pepper_version" INTEGER NOT NULL DEFAULT 1,
    "pin_updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "recovery_email" TEXT,
    "recovery_email_verified_at" TIMESTAMPTZ(3),
    "failed_attempts" INTEGER NOT NULL DEFAULT 0,
    "last_failed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "customer_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "customer_profile_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "absolute_expires_at" TIMESTAMPTZ(3) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(3),
    "revoked_reason" TEXT,
    "ip_hash" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_action_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "customer_profile_id" UUID NOT NULL,
    "purpose" "CustomerTokenPurpose" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "target_email" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_action_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customer_auth_attempts" (
    "id" UUID NOT NULL,
    "customer_code" TEXT,
    "ip_hash" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "succeeded" BOOLEAN NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customer_auth_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "customer_credentials_user_id_key" ON "customer_credentials"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "customer_credentials_customer_profile_id_key" ON "customer_credentials"("customer_profile_id");

-- CreateIndex
CREATE UNIQUE INDEX "customer_sessions_token_hash_key" ON "customer_sessions"("token_hash");

-- CreateIndex
CREATE INDEX "customer_sessions_customer_profile_id_revoked_at_idx" ON "customer_sessions"("customer_profile_id", "revoked_at");

-- CreateIndex
CREATE INDEX "customer_sessions_user_id_revoked_at_idx" ON "customer_sessions"("user_id", "revoked_at");

-- CreateIndex
CREATE INDEX "customer_sessions_expires_at_idx" ON "customer_sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "customer_action_tokens_token_hash_key" ON "customer_action_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "customer_action_tokens_user_id_purpose_used_at_idx" ON "customer_action_tokens"("user_id", "purpose", "used_at");

-- CreateIndex
CREATE INDEX "customer_action_tokens_customer_profile_id_purpose_idx" ON "customer_action_tokens"("customer_profile_id", "purpose");

-- CreateIndex
CREATE INDEX "customer_auth_attempts_ip_hash_customer_code_action_created_idx" ON "customer_auth_attempts"("ip_hash", "customer_code", "action", "created_at" DESC);

-- CreateIndex
CREATE INDEX "customer_auth_attempts_ip_hash_action_created_at_idx" ON "customer_auth_attempts"("ip_hash", "action", "created_at" DESC);

-- CreateIndex
CREATE INDEX "customer_auth_attempts_customer_code_action_created_at_idx" ON "customer_auth_attempts"("customer_code", "action", "created_at" DESC);

-- AddForeignKey
ALTER TABLE "customer_credentials" ADD CONSTRAINT "customer_credentials_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_credentials" ADD CONSTRAINT "customer_credentials_customer_profile_id_fkey" FOREIGN KEY ("customer_profile_id") REFERENCES "customer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_sessions" ADD CONSTRAINT "customer_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_sessions" ADD CONSTRAINT "customer_sessions_customer_profile_id_fkey" FOREIGN KEY ("customer_profile_id") REFERENCES "customer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_action_tokens" ADD CONSTRAINT "customer_action_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_action_tokens" ADD CONSTRAINT "customer_action_tokens_customer_profile_id_fkey" FOREIGN KEY ("customer_profile_id") REFERENCES "customer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- =============================================================================
-- 1. DEFENSE-IN-DEPTH CHECK CONSTRAINTS ON NEW AUTH TABLES
-- =============================================================================
ALTER TABLE public.customer_credentials
  ADD CONSTRAINT chk_customer_credentials_pin_algo CHECK (pin_algorithm = 'argon2id'),
  ADD CONSTRAINT chk_customer_credentials_pepper_ver CHECK (pin_pepper_version >= 1),
  ADD CONSTRAINT chk_customer_credentials_failed_non_neg CHECK (failed_attempts >= 0);

ALTER TABLE public.customer_sessions
  ADD CONSTRAINT chk_customer_sessions_expiry_order CHECK (absolute_expires_at >= expires_at);

ALTER TABLE public.customer_action_tokens
  ADD CONSTRAINT chk_customer_action_tokens_expiry_gt_created CHECK (expires_at > created_at);

-- =============================================================================
-- 2. NORMALIZED EMAIL & MOBILE UNIQUENESS (DB-LEVEL, RACE-SAFE)
-- =============================================================================
CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower_unique
  ON public.users (lower(trim(email)))
  WHERE email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_credentials_recovery_email_lower_unique
  ON public.customer_credentials (lower(trim(recovery_email)))
  WHERE recovery_email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_last10_unique
  ON public.users (right(regexp_replace(phone, '\D', '', 'g'), 10))
  WHERE phone IS NOT NULL;

-- Enforce strict Indian E.164 on NEW/UPDATED rows without failing on existing mock seed rows
ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS chk_users_phone_e164,
  ADD CONSTRAINT chk_users_phone_e164
    CHECK (phone IS NULL OR phone ~ '^\+91[6-9][0-9]{9}$') NOT VALID;

-- =============================================================================
-- 3. CUSTOMER ID SEQUENCE (DYNAMICALLY INITIALIZED ABOVE EXISTING MAX)
-- =============================================================================
CREATE SEQUENCE IF NOT EXISTS public.customer_code_seq;

DO $$
DECLARE
  v_max_suffix BIGINT;
  v_next_val   BIGINT;
BEGIN
  SELECT COALESCE(MAX(regexp_replace(customer_code, '^AB-CUS-', '')::BIGINT), 100000)
  INTO v_max_suffix
  FROM public.customer_profiles
  WHERE customer_code ~ '^AB-CUS-[0-9]+$';

  v_next_val := v_max_suffix + 1;
  -- With existing live max 873531, initializes next value to 873532 (is_called = false)
  PERFORM setval('public.customer_code_seq', v_next_val, false);
END $$;

REVOKE ALL ON SEQUENCE public.customer_code_seq FROM PUBLIC, anon, authenticated;

-- =============================================================================
-- 4. CUSTOMER ID IMMUTABILITY TRIGGER (SECURITY INVOKER, EMPTY SEARCH PATH)
-- =============================================================================
CREATE SCHEMA IF NOT EXISTS app_private;

CREATE OR REPLACE FUNCTION app_private.prevent_customer_code_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF NEW.customer_code IS DISTINCT FROM OLD.customer_code THEN
    RAISE EXCEPTION 'customer_code is immutable once assigned.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION app_private.prevent_customer_code_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_customer_profiles_immutable_code ON public.customer_profiles;
CREATE TRIGGER trg_customer_profiles_immutable_code
BEFORE UPDATE ON public.customer_profiles
FOR EACH ROW EXECUTE FUNCTION app_private.prevent_customer_code_change();

-- =============================================================================
-- 5. RLS LOCKDOWN (ZERO POLICIES + EXPLICIT REVOKES ON ALL 4 AUTH TABLES)
-- =============================================================================
ALTER TABLE public.customer_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_action_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_auth_attempts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.customer_credentials FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.customer_sessions FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.customer_action_tokens FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.customer_auth_attempts FROM PUBLIC, anon, authenticated;
