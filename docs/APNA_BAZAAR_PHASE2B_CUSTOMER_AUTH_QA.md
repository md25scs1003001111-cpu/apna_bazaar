# Apna Bazaar — Phase 2B Customer ID + PIN Auth QA Report (Post-Fix)

> **Branch:** `feature/phase-2b-customer-pin` (base commit **`b888e31`**, uncommitted fixes ready for review)  
> **Scope:** Implementation & verification of all 5 QA audit findings (`B-1`, `B-2`, `B-3`, `B-4`, `B-5`)  
> **Date:** 2026-12-31

---

## 1. Fixes Implemented

| ID | Severity | Status | Summary of Fix |
|---|---|---|---|
| **B-1** | **High** | **Fixed** | Removed automatic `useEffect` POST on mount from `src/app/auth/customer/verify-email/page.tsx`. Added an explicit **"Confirm & Verify Email"** screen with a `useRef` in-flight guard and distinct UI states (`ready`, `submitting`, `verified`, `expired_or_used`, `missing_token`, `error`). Eliminates React Strict Mode double-POST false failures and email-scanner prefetch consumption. |
| **B-2** | **Medium** | **Fixed** | Moved `buildServerAppUrl()` **inside** `deliverEmailSafely()` in `resendCustomerEmailVerification()`, `requestCustomerPinReset()`, and `migrateLegacySupabaseCustomerToPin()` in `src/lib/customer-auth/service.ts`, plus safe status logging (`provider`, `sent`, `previewOnly` — no tokens/emails/secrets). Missing/invalid `APP_ORIGIN` or provider errors can never roll back or HTTP-500 a committed account operation. |
| **B-3** | **Medium** | **Fixed** | Added DB-backed, advisory-locked rate limiting to `changeCustomerPin()` (and passed `ipBucket` + `Retry-After` headers in `POST /api/auth/customer/change-pin`): **5 wrong `currentPin` failures / 15 min per account across ALL sessions** + **15 attempts / 15 min per IP**, reserving failure row before Argon2id verification. |
| **B-4** | **Medium** | **Fixed** | Added `src/components/customer/CustomerSecurityCard.tsx` (rendered on `/account` for `customer_pin` sessions) with **Resend Verification Email** (loading/cooldown/honest preview-vs-sent/error) and **Change 6-Digit PIN** (show/hide, validation, loading/success/error). Also added a **Resend verification email** button on `/auth/customer/register`'s post-registration screen. |
| **B-5** | **Low** | **Fixed** | Switched `verifyCustomerEmailToken()` and `resetCustomerPinWithToken()` to use PostgreSQL authoritative **`now()`** directly inside atomic single-use `UPDATE ... SET used_at = now() WHERE ... AND used_at IS NULL AND expires_at > now() RETURNING ... used_at` (retaining `meta.now` override strictly for deterministic tests). |

---

## 2. Files Changed
**Modified:**
- `src/app/auth/customer/verify-email/page.tsx` (`B-1`)
- `src/lib/customer-auth/service.ts` (`B-2`, `B-3`, `B-5`)
- `src/app/api/auth/customer/change-pin/route.ts` (`B-3` IP bucket + `Retry-After`)
- `src/app/account/page.tsx` (`B-4` renders `<CustomerSecurityCard />`)
- `src/app/auth/customer/register/page.tsx` (`B-4` resend verification button)
- `tests/customer-auth-phase2b2.test.ts` (`B-1` & `B-4` regression tests)
- `tests/customer-auth-phase2b2.integration.ts` (`B-2` & `B-3` live DB regression tests)

**Created:**
- `src/components/customer/CustomerSecurityCard.tsx` (`B-4`)
- `docs/APNA_BAZAAR_PHASE2B_CUSTOMER_AUTH_QA.md` (this report)

**Untouched:** `.env.local`, Prisma schema/migrations, Supabase settings, retailer/admin authentication, existing customer records, Git history (`main` untouched).

---

## 3. Test & Build Evidence

### Unit Tests, TypeScript, ESLint & Build
- `tests/auth-phase2.test.ts`: **9/9 passed**
- `tests/customer-auth-phase2b1.test.ts`: **12/12 passed**
- `tests/customer-auth-phase2b2.test.ts`: **6/6 passed** (includes `B-1` & `B-4` regression assertions)
- `tests/customer-welcome-email.test.ts`: **7/7 passed**
- `tests/customer-email-verified-notification.test.ts`: **4/4 passed**
- **TypeScript** (`npx tsc --noEmit`): **0 errors**
- **ESLint** (`npm run lint`): **0 errors / 0 warnings**
- **Production Next.js build** (`npm run build`): **Succeeded (`60/60` pages)**

### Live Supabase Integration Tests (`apna-bazaar-development`, `EMAIL_PROVIDER=console RESEND_API_KEY=""`)
All **10/10** passed (`task-1487`, `1m47s`, zero real emails sent):
1. Register Customer A & B with normalized email/mobile and honest preview notice.
2. Duplicate email & mobile return `409`.
3. Unknown Customer ID & wrong PIN return identical generic `401`.
4. Concurrent burst login failures trigger atomic IP throttle (`429`) without locking other IPs.
5. Email verification handles invalid, expired, concurrent replay (strictly 1 success + 1 notification), reused, already-verified (`confirmationEmailDelivery: null`), and provider failure safely.
6. Forgot PIN generic response + concurrent reset-pin replay consumes token once and revokes all sessions.
7. Expired reset token rejected; logout vs. renewal never revives revoked session.
8. **`B-2` + `B-3` verified live:** `changeCustomerPin` isolates Customer A, revokes other sessions on legitimate change, **throttles 8 concurrent wrong `currentPin` guesses split across 2 different sessions & IPs (`5 × 401` + `3 × 429`)**, and missing `APP_ORIGIN` in production does **not** throw from `requestCustomerPinReset()` or `resendCustomerEmailVerification()`.
9. Absolute 30-day session expiry prevents sliding renewal past ceiling.
10. Login fails closed if stored `pinPepperVersion` mismatches.

### Post-Test Cleanup Verification (`apna-bazaar-development`)
- `customer_profiles`: `["AB-CUS-100001","AB-CUS-342597","AB-CUS-873531","AB-CUS-873532","AB-CUS-873533"]` (unchanged)
- `users = 10`, `auth.users = 3`, `customer_credentials = 2`, `customer_sessions = 4`, `customer_action_tokens = 2`, `customer_auth_attempts = 7`
- `any_leftover_test_users = 0`
- `customer_code_seq`: `last_value = 873534`, `is_called = false`

---

## 4. Remaining Risks (Deferred / Launch Gates)
- **Custom domain for Resend (`R-3` / Sandbox limit):** `onboarding@resend.dev` can deliver only to the account owner address (`zeeshaniit940@gmail.com`). Public launch requires a verified custom domain with SPF/DKIM/DMARC.
- **In-process idempotency cache (`R-3`):** Resets on restart / not shared across serverless instances; Resend adds `Idempotency-Key`, while Brevo is at-least-once. Atomic single-use DB token consumption protects email-verified confirmation from token replay.
- **Forgot-PIN timing delta (`R-1`):** Eligible accounts execute a DB write + email call while unknown/unverified IDs return immediately; consider async queue dispatch post-MVP.
- **Shared rate-limit bucket (`R-2`):** `resend-verification` shares the `"forgot_pin"` IP bucket (`5/hr`).
- **Distributed-attack alerting (`R-4`):** Multi-IP failures log a `console.warn` only; automated alert emails can be wired later.
- **Marketplace routes (`R-5`):** `/orders`, `/cart`, `/addresses`, `/lists` remain on `StoreContext` mock data until Phase 3 backend wiring.
- **Manual mobile browser QA:** Click-through testing of the new **Confirm & Verify Email** screen, **Resend Verification Email** button, and **Change PIN** card on mobile (`360px–430px`) is recommended before merging.
