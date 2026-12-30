-- =============================================================================
-- Apna Bazaar — Safe First-Admin Bootstrap Procedure (Run Manually as postgres)
-- =============================================================================
-- PURPOSE:
--   Grants the `'admin'` role to ONE explicitly verified Supabase Auth account
--   inside Supabase SQL Editor. NEVER run with arbitrary/unverified inputs.
--
-- SAFEGUARDS:
--   1. Requires BOTH exact `auth.users.id` UUID AND exact verified email.
--   2. Refuses to run if the email is unconfirmed (`email_confirmed_at IS NULL`).
--   3. Refuses to run if ANY `'admin'` account already exists (first-admin only;
--      subsequent admins must be granted by an existing admin via `/api/admin/roles`).
--   4. Fails cleanly if the placeholder strings are not replaced.
-- =============================================================================

DO $$
DECLARE
  v_auth_user_id TEXT := '<EXPECTED_AUTH_USER_UUID>';
  v_admin_email  TEXT := '<VERIFIED_ADMIN_EMAIL>';
  v_matched_email TEXT;
  v_existing_admins INT;
  v_app_user_id UUID;
BEGIN
  IF v_auth_user_id LIKE '<%' OR v_admin_email LIKE '<%' THEN
    RAISE EXCEPTION 'Replace <EXPECTED_AUTH_USER_UUID> and <VERIFIED_ADMIN_EMAIL> before running.';
  END IF;

  SELECT COUNT(*) INTO v_existing_admins
  FROM public.user_roles
  WHERE role = 'admin';

  IF v_existing_admins > 0 THEN
    RAISE EXCEPTION 'Bootstrap aborted: % admin role assignment(s) already exist. Use an existing admin session via /api/admin/roles instead.', v_existing_admins;
  END IF;

  SELECT lower(email) INTO v_matched_email
  FROM auth.users
  WHERE id::text = v_auth_user_id
    AND lower(email) = lower(v_admin_email)
    AND email_confirmed_at IS NOT NULL
  LIMIT 1;

  IF v_matched_email IS NULL THEN
    RAISE EXCEPTION 'Bootstrap aborted: no CONFIRMED auth.users row matched BOTH the provided UUID and email.';
  END IF;

  INSERT INTO public.users (id, auth_provider_id, email, is_verified, is_active, updated_at)
  VALUES (gen_random_uuid(), v_auth_user_id, v_matched_email, true, true, now())
  ON CONFLICT (auth_provider_id) DO UPDATE
    SET email = EXCLUDED.email, is_verified = true, updated_at = now()
  RETURNING id INTO v_app_user_id;

  INSERT INTO public.user_profiles (id, user_id, display_name, initials, updated_at)
  VALUES (gen_random_uuid(), v_app_user_id, 'Apna Bazaar Admin', 'AB', now())
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (id, user_id, role)
  VALUES (gen_random_uuid(), v_app_user_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;

  RAISE NOTICE 'First admin role granted strictly to verified account % (app_user_id=%).', v_matched_email, v_app_user_id;
END $$;
