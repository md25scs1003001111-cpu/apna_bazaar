# Apna Bazaar — Phase 2B-2 Implementation & Verification Report

> **Branch:** `feature/phase-2b-customer-pin` (branched from `feature/phase-2-auth-rbac` @ `9f7e392`)  
> **Base Commits:** Phase 2B-1 `87fc9e7` · Security Hardening `6b91010`  
> **Development Budget:** **₹0** (existing Supabase Free tier, PostgreSQL, Argon2id, local console preview adapter)  
> **Date:** 2026-12-31

---

## 1. Architecture Implemented
Implemented **Option B (Application-Managed Customer ID + 6-Digit PIN Auth, Supabase Auth retained for Retailers & Admins)** strictly per [APNA_BAZAAR_CUSTOMER_ID_PIN_ARCHITECTURE.md](file:///Users/zeeshan/shop/docs/APNA_BAZAAR_CUSTOMER_ID_PIN_ARCHITECTURE.md) (Rev 3.1):
- **Customers:** Permanent sequential `AB-CUS-XXXXXX` ID (next available **`AB-CUS-873532`**) + 6-digit PIN hashed with peppered Argon2id + opaque SHA-256-hashed DB-backed `ab_customer_session` cookies (`HttpOnly`, `SameSite=Lax`, `Secure` in deployed envs).
- **Retailers & Admins:** Remain 100% on Supabase Auth (`sb-<ref>-auth-token*` cookies + PostgreSQL RLS). `src/lib/auth/guards.ts`, `/api/retailer/**`, `/api/admin/**`, and retailer screens are unchanged.
- **No synthetic Supabase users or hidden passwords:** Zero fake emails, zero fake OTPs, zero client-side role trust.

---

## 2. Files Created & Modified

### Server Library Modules (Created)
- `src/lib/customer-auth/http.ts` — Cookie setter/clearer (clamped `Max-Age`), same-origin CSRF check, trusted-proxy IP resolution (`MissingClientIpError` fail-closed in prod), server-configured origin URL builder, safe JSON parser.
- `src/lib/customer-auth/session.ts` — DB-backed opaque sessions, atomic conditional sliding renewal (`LEAST(now + 7d, absolute_expires_at)`), non-revival guards, revocation helpers, `requireApiCustomer()`, and `mapCustomerContextToAccount()`.
- `src/lib/customer-auth/service.ts` — Core concurrency-safe workflows using PostgreSQL advisory locks + authoritative DB clock (`SELECT pg_advisory_xact_lock(...)::text AS locked, now() AS db_now`): registration, login (with atomic CAS lazy pepper rehash), email verification, resend verification, generic `forgot-pin`, atomic `reset-pin`, `change-pin`, and legacy Supabase migration bridge.

### API Route Handlers
**Created:**
- `POST /api/auth/customer/register`
- `POST /api/auth/customer/login` (refuses cross-role login if an active Retailer/Admin Supabase session exists)
- `POST /api/auth/customer/verify-email`
- `POST /api/auth/customer/resend-verification`
- `POST /api/auth/customer/forgot-pin`
- `POST /api/auth/customer/reset-pin`
- `POST /api/auth/customer/change-pin`
- `POST /api/auth/customer/migrate-pin` (requires verified legacy Supabase Auth `customer` session)

**Modified:**
- `GET /api/auth/me` — Dual-mode, strictly isolated: resolves `ab_customer_session` (`authSource: "customer_pin"`) first, falling back to Supabase Auth (`authSource: "supabase"`). Clears stale/revoked `ab_customer_session` cookies automatically.
- `POST /api/auth/logout` — Same-origin CSRF check; atomically revokes `ab_customer_session` and/or signs out Supabase Auth (`scope: "local"`).

### Customer UI Integration
**Modified:**
- `src/app/auth/customer/page.tsx` — Copy updated to Customer ID + 6-digit PIN.
- `src/app/auth/customer/login/page.tsx` — Primary form switched to Customer ID + 6-digit PIN (numeric keypad, show/hide PIN, Forgot PIN, Migrate existing account), while preserving the existing Supabase email+password form for `?redirect=/admin` admin sign-in.
- `src/app/auth/customer/register/page.tsx` — Full Name, Mobile (`+91`), Recovery Email, 6-digit PIN + confirm → displays permanent `AB-CUS-XXXXXX` ID with copy button + honest dev email verification notice.
- `src/context/StoreContext.tsx` — Removed `if (!isSupabaseConfigured())` gate before `/api/auth/me` and `/api/auth/logout` so Customer ID + PIN sessions hydrate and log out regardless of Supabase client env configuration.

**Created:**
- `src/app/auth/customer/forgot-pin/page.tsx`
- `src/app/auth/customer/reset-pin/page.tsx`
- `src/app/auth/customer/verify-email/page.tsx`
- `src/app/auth/customer/migrate-pin/page.tsx`

### Automated Tests
**Created:**
- `tests/register-server-only.cjs` — Test-only loader stub for `import "server-only"`.
- `tests/customer-auth-phase2b2.test.ts` — 4 HTTP/CSRF/cookie/IP/origin unit tests.
- `tests/customer-auth-phase2b2.integration.ts` — 10 live PostgreSQL integration tests against `apna-bazaar-development` (self-cleaning `finally` block).

---

## 3. Database Changes & Migration Details
- **Zero new schema migrations required** in Phase 2B-2 — all 4 tables, sequence (`873532`), immutability trigger, normalized unique indexes, `chk_users_phone_e164 NOT VALID`, and RLS revokes deployed in Phase 2B-1 (`20261231000001_add_customer_id_pin_auth`) were reused directly.
- Confirmed post-test database state on `apna-bazaar-development` (`snobhkhoupiwhsntxvjp`):
  - `customer_profiles`: `["AB-CUS-100001", "AB-CUS-342597", "AB-CUS-873531"]` (unchanged)
  - `public.customer_code_seq`: `last_value = 873532`, `is_called = false`
  - `users = 8`, `auth.users = 3`
  - `customer_credentials = 0`, `customer_sessions = 0`, `customer_action_tokens = 0`, `customer_auth_attempts = 0`

---

## 4. Customer Flows
- **Register:** Validates inputs + PIN policy → reserves IP rate-limit attempt → Argon2id hashes PIN → allocates `AB-CUS-XXXXXX` inside retry-wrapped fresh `prisma.$transaction` → inserts user/profile/role/credential/action token/session → dispatches `email_verify` preview → returns `201` + `HttpOnly` cookie + `customerCode` (never returns raw tokens or hashes).
- **Login:** Normalizes ID → serializes IP + pair rate limits using advisory locks & Postgres `now()` → filters failures strictly after last successful login from that IP → runs dummy Argon2id verify for unknown/inactive/credential-less IDs → verifies strictly against `storedPepperVersion` → atomic CAS lazy rehash when `rehashRequired` → clears `failedAttempts` → sets `ab_customer_session` cookie.
- **Email Verification & Resend:** Atomic single-use SQL `UPDATE ... WHERE used_at IS NULL AND expires_at > now() RETURNING *` updates `recovery_email_verified_at` and `users.is_verified`. Resend enforces 60s per-account cooldown + IP limit.
- **Forgot PIN & Reset PIN:** `forgot-pin` always returns generic `200` (zero enumeration). `reset-pin` consumes token atomically, validates phone-matching PIN policy before consuming, updates Argon2id hash, clears failure counter, and revokes **all** active sessions (`revoked_reason = 'pin_reset'`).
- **Change PIN:** Requires active `requireApiCustomer()` session, verifies current PIN, rejects reuse, and revokes all *other* sessions.

---

## 5. Security Controls & Real Bugs Caught Live
Two real bugs were caught and fixed during live Supabase integration testing:
1. **Client-vs-Supabase clock skew (`ts <= nowMs`):** Freshly written `customer_auth_attempts` rows using Postgres `DEFAULT CURRENT_TIMESTAMP` could appear slightly ahead of the client laptop clock, causing rate-limit queries to skip them. **Fixed** by fetching authoritative `db_now` from PostgreSQL inside `acquireAdvisoryLock()` and writing `createdAt: txNow` explicitly.
2. **Prisma `P2010` deserialization of `void`:** `pg_advisory_xact_lock(...)` returns Postgres `void`, which Prisma `$queryRaw` cannot deserialize directly. **Fixed** with `SELECT pg_advisory_xact_lock(...)::text AS locked, now() AS db_now`.

---

## 6. Existing Account Transition Status
- **`AB-CUS-873531`** (verified email, no phone, 1 address, 0 orders) and **`AB-CUS-342597`** (verified phone, no email, 1 address, 0 orders) were **not** bulk-mutated or given synthetic PINs. Both preserve all existing data and can transition self-service via `/auth/customer/migrate-pin` (`POST /api/auth/customer/migrate-pin`) while signed into their existing Supabase Auth session.
- **`AB-CUS-100001`** (mock seed) remains untouched and non-loginable.
- **`auth.users`** (3 rows) untouched.

---

## 7. Automated Test Results
- **Phase 2 regression tests** (`tests/auth-phase2.test.ts`): **9/9 passed**
- **Phase 2B-1 hardened tests** (`tests/customer-auth-phase2b1.test.ts`): **12/12 passed**
- **Phase 2B-2 HTTP/CSRF/cookie/IP/origin unit tests** (`tests/customer-auth-phase2b2.test.ts`): **4/4 passed**
- **TypeScript** (`npx tsc --noEmit`): **0 errors**
- **ESLint** (`npm run lint`): **0 errors / 0 warnings**
- **Production Next.js build** (`npm run build`): **Succeeded (`60/60` pages generated)**

---

## 8. Live Supabase Integration Test Results (`apna-bazaar-development`)
All **10/10** live tests passed via `tests/customer-auth-phase2b2.integration.ts` (`connection_limit=5` for burst concurrency test):
1. Register Customer A & B with normalized email/mobile, SHA-256 session storage, and honest preview-only email notice.
2. Duplicate email (case-variant) & mobile (formatted) return `409` conflicts.
3. Unknown Customer ID & wrong PIN return identical generic `401` message.
4. 10-way concurrent burst login failures trigger atomic IP throttle (`5 × 401` + `5 × 429`) without locking other IPs; legitimate login resets `failedAttempts = 0`.
5. Concurrent `verify-email` token replay allows strictly 1 success.
6. Generic `forgot-pin` anti-enumeration response; concurrent `reset-pin` replay consumes token once, revokes all prior sessions, rejects old PIN, accepts new PIN.
7. Expired reset token rejected; logout vs. sliding-renewal race never revives revoked session.
8. `change-pin` isolates Customer A from B and revokes other active sessions.
9. Expired 30-day absolute session prevents sliding renewal past ceiling.
10. Login fails closed when `pinPepperVersion` does not match active/previous pepper.

*(All synthetic test rows were deleted and `customer_code_seq` was restored to `873532` in `finally`.)*

---

## 9. Manual Browser Tests Still Pending
- Visual and touch QA on actual mobile (`360px–430px`) and desktop (`1440px`) browsers for:
  - `/auth/customer/register` (new Customer ID card, copy button, honest dev preview notice).
  - `/auth/customer/login` (numeric keypad, show/hide PIN, error states, redirect to `/home`).
  - `/auth/customer/forgot-pin` → terminal preview link → `/auth/customer/reset-pin`.
  - `/auth/customer/verify-email` (verified vs. reused link).
  - Self-service migration of `AB-CUS-873531` and `AB-CUS-342597` via `/auth/customer/migrate-pin` once you choose their PINs.
  - Admin sign-in via `/auth/customer/login?redirect=/admin`.

---

## 10. Known Limitations
- **Email delivery is local console preview only (`₹0` budget):** No emails are delivered to external inboxes until a real transactional provider (e.g., Resend/Brevo/SES) + verified custom domain (SPF/DKIM/DMARC) are configured. Production remains fail-closed if `EMAIL_PROVIDER=console`.
- **Local `.env.local` persistent secrets:** Set persistent random `PIN_PEPPER` and `IP_HASH_SECRET` values in `.env.local` before manual browser testing, otherwise local dev uses ephemeral in-memory fallbacks that invalidate PIN hashes on server restart.
- **Unrelated pre-existing Supabase advisories:** `public._prisma_migrations` RLS disabled (metadata table, compatible with enabling RLS later) and `auth_leaked_password_protection` (Pro plan+ only).
- **Marketplace data still mock:** Customer shopping pages remain on `StoreContext` until Phase 3 backend wiring.

---

## 11. Git Status
- **Branch:** `feature/phase-2b-customer-pin`
- **Commit / Push:** Recorded in the final chat response immediately after committing and pushing this report.
- **Untouched branches:** `feature/phase-2-auth-rbac` (`9f7e392`), `main` (`3ecdab6`).
