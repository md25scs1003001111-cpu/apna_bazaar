# Apna Bazaar — Phase 2 Real Authentication, OTP & RBAC Report

> **Date:** 2026-12-30  
> **Branch:** `feature/phase-2-auth-rbac` (branched cleanly from Phase 1 checkpoint `3ecdab6`)  
> **Supabase Project:** `apna-bazaar-development` (`ap-south-1`, Free Tier)  
> **Additional Development Cost:** **₹0** (no paid SMS, no paid SMTP, no Supabase upgrade, no paid add-ons)

---

## 1. Architecture Summary

- **Design document:** [APNA_BAZAAR_PHASE2_AUTH_DESIGN.md](file:///Users/zeeshan/shop/docs/APNA_BAZAAR_PHASE2_AUTH_DESIGN.md)
- **Supabase packages installed (pinned):** `@supabase/supabase-js@2.103.0`, `@supabase/ssr@0.10.2`
- **Next.js 16 SSR & Proxy convention:**
  - Uses [src/proxy.ts](file:///Users/zeeshan/shop/src/proxy.ts) (replaces deprecated `middleware.ts`) invoking `updateSession()` from [src/lib/supabase/proxy.ts](file:///Users/zeeshan/shop/src/lib/supabase/proxy.ts).
  - Refreshes cookie-backed sessions via `supabase.auth.getClaims()` and optimistically redirects unauthenticated `/admin` requests to `/auth/customer/login?redirect=/admin`.
  - Separate clients: [client.ts](file:///Users/zeeshan/shop/src/lib/supabase/client.ts) (browser), [server.ts](file:///Users/zeeshan/shop/src/lib/supabase/server.ts) (Server Components / Route Handlers), [proxy.ts](file:///Users/zeeshan/shop/src/lib/supabase/proxy.ts) (session refresh), [admin.ts](file:///Users/zeeshan/shop/src/lib/supabase/admin.ts) (`server-only`, gated by `SUPABASE_SERVICE_ROLE_KEY`).
- **Single provisioning source of truth:** [src/lib/auth/provisioning.ts](file:///Users/zeeshan/shop/src/lib/auth/provisioning.ts) (atomic Prisma transactions; no duplicate DB auth triggers). Never auto-creates accounts on login, never grants `'admin'`, never auto-merges unverified email/phone identities, and creates retailers/stores strictly as `PENDING_VERIFICATION` with `isMockSeed: false`.
- **Authoritative RBAC:** [src/lib/auth/guards.ts](file:///Users/zeeshan/shop/src/lib/auth/guards.ts) always calls `supabase.auth.getUser()` and queries `public.user_roles` in PostgreSQL. Never trusts client-supplied roles, query params, or `localStorage`.

---

## 2. Files Created & Modified

### New Infrastructure & Auth API Routes
- `src/lib/supabase/config.ts`, `client.ts`, `server.ts`, `proxy.ts`, `admin.ts`
- `src/proxy.ts`
- `src/lib/auth/types.ts`, `validation.ts`, `provisioning.ts`, `guards.ts`
- `src/app/auth/confirm/route.ts` (email verification & password recovery callback)
- `src/app/auth/forgot-password/page.tsx`
- `src/app/auth/reset-password/page.tsx`
- `src/app/api/auth/me/route.ts`
- `src/app/api/auth/logout/route.ts`
- `src/app/api/auth/provision/customer/route.ts`
- `src/app/api/auth/provision/retailer/route.ts`
- `src/app/api/retailer/stores/route.ts`
- `src/app/api/admin/stores/route.ts`
- `src/app/api/admin/stores/[id]/approval/route.ts`
- `src/app/api/admin/roles/route.ts`
- `src/app/admin/AdminConsoleClient.tsx`
- `tests/auth-phase2.test.ts`
- `docs/APNA_BAZAAR_PHASE2_AUTH_DESIGN.md`, `docs/APNA_BAZAAR_PHASE2_AUTH_REPORT.md`

### Updated Existing Files (UI Preserved)
- [src/context/StoreContext.tsx](file:///Users/zeeshan/shop/src/context/StoreContext.tsx) — added `authenticatedAccount` / `syncAuthenticatedAccount`, real `/api/auth/me` mount hydration (stops trusting stale `localStorage` `session` when Supabase Auth is configured), real `/api/auth/logout` + `signOut()` on logout.
- [src/app/admin/page.tsx](file:///Users/zeeshan/shop/src/app/admin/page.tsx) — replaced unguarded localStorage simulator with server-verified `AdminGate` (`<Suspense>` per Next.js 16 Cache Components).
- [src/app/auth/customer/page.tsx](file:///Users/zeeshan/shop/src/app/auth/customer/page.tsx), [login/page.tsx](file:///Users/zeeshan/shop/src/app/auth/customer/login/page.tsx), [register/page.tsx](file:///Users/zeeshan/shop/src/app/auth/customer/register/page.tsx) — removed all fake `mockOtp` generators and hardcoded demo passwords; wired to real Supabase Auth email/password, phone OTP (`+91`, 60s resend cooldown, honest Test OTP Mode label), and `/api/auth/provision/customer`.
- [src/app/owner/login/page.tsx](file:///Users/zeeshan/shop/src/app/owner/login/page.tsx), [src/app/auth/retailer/register/page.tsx](file:///Users/zeeshan/shop/src/app/auth/retailer/register/page.tsx) — wired to real Supabase Auth email/password, phone OTP, and `/api/auth/provision/retailer`.
- [.env.example](file:///Users/zeeshan/shop/.env.example) — added safe placeholders (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_PHONE_OTP_MODE="test"`, `aws-1-ap-south-1` hint).
- `package.json`, `package-lock.json` — added `@supabase/supabase-js@2.103.0`, `@supabase/ssr@0.10.2`.

**Zero database schema changes or breaking migrations were required.** All 46 Phase 1 tables and RLS policies already supported Phase 2 cleanly.

**Zero fake OTP code remaining:** Verified `grep -rn "mockOtp|generatedMockOtp" src/` returns zero matches.

---

## 3. Test Results

### A. Unit & Security Validation Tests (`npx tsx tests/auth-phase2.test.ts`)
**`8/8` PASSED:**
- Email normalization & validation
- Indian `+91` mobile E.164 normalization & invalid-number rejection
- 6-digit OTP, 6-digit PIN, 15-char GSTIN validators
- Password length validation
- Open-redirect blocking (`//evil.com`, `https://evil.com`, `/\\evil.com` → fallback)
- Safe Supabase error message mapping

### B. Live HTTP RBAC & Proxy Tests (Against `next start`)
**`14/14` PASSED:**
- `GET /`, `/auth/customer/login`, `/auth/forgot-password`, `/auth/reset-password`, `/owner/login` → `200`
- `GET /admin` (unauthenticated) → `307 /auth/customer/login?redirect=%2Fadmin`
- `GET /api/auth/me` (unauthenticated) → `401`
- `POST /api/auth/provision/customer` (unauthenticated) → `401`
- `POST /api/auth/provision/retailer` (unauthenticated) → `401`
- `GET /api/retailer/stores` (unauthenticated) → `401`
- `GET /api/admin/stores` (unauthenticated) → `401`
- `PATCH /api/admin/stores/fake/approval` (unauthenticated) → `401`
- `POST /api/admin/roles` (unauthenticated) → `401`
- `GET /auth/confirm` (missing token) → `307 /auth/customer/login?authError=confirmation_failed`

### C. Live Supabase Auth Endpoint Tests (`apna-bazaar-development`)
- Wrong password login rejected → `400 Invalid login credentials` (**PASS**)
- Invalid phone OTP verify rejected → `403 Token has expired or is invalid` (**PASS**)
- Phone OTP send check → `400 Unsupported phone provider` (**EXPECTED** — confirms Phone provider is currently disabled on the hosted project; see Setup Steps below)

### D. Live PostgreSQL Provisioning & Isolation Tests (Prisma, cleaned up afterward)
- Login lookup on missing `auth_provider_id` does not auto-create user (**PASS**)
- Customer provisioning assigns `['customer']` role only (**PASS**)
- Duplicate email rejected by DB unique constraint (**PASS**)
- Retailer provisioning creates `['retailer']` role + `PENDING_VERIFICATION` store with `isMockSeed = false` (**PASS**)
- *(Plus Phase 1 live RLS tests verified retailer self-approval blocked `42501`, cross-customer/cross-retailer isolation, and admin-only `store_approval_logs` writes.)*

### E. Build, Lint & TypeScript
| Check | Result |
|---|---|
| `npx tsc --noEmit` | Passed (0 errors) |
| `npm run lint` | Passed (0 errors, 0 warnings) |
| `npm run build` | Passed (`48/48` routes + `ƒ Proxy (Middleware)`) |
| `mockOtp` / fake OTP grep | Zero remaining matches in `src/` |

---

## 4. Dashboard Setup Steps Required for Interactive OTP / Email Testing (₹0)

To interactively complete **Phone OTP** and **Email Confirmation / Password Reset** flows in the browser without spending ₹1:

1. **Test Phone Numbers (₹0, no real SMS):**
   - Open **Supabase Dashboard → `apna-bazaar-development` → Authentication → Providers → Phone**.
   - Enable the Phone provider using placeholder Twilio credentials (zero SMS will be sent for test numbers).
   - Add **Test Phone Numbers and OTPs** (e.g., `919800000001=123456`, `919800000002=654321`) strictly inside Supabase Dashboard — **never** put test OTP codes into repository source files.
2. **Email Redirect URLs (₹0, built-in free email):**
   - Open **Authentication → URL Configuration** and add `http://localhost:3000/**` (and your LAN IP if testing on mobile) to **Redirect URLs**.
   - Optional: update **Confirm signup** and **Reset password** templates to use `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` (or `type=recovery`) for cross-browser confirmation support.
3. **First Admin Account (secure manual bootstrap):**
   - Sign up via email, then insert a single `'admin'` row into `public.user_roles` via SQL Editor as `postgres`. No public registration route can ever grant `'admin'`.

---

## 5. Remaining Limitations & Honest Disclosures

- **Live SMS OTP delivery is NOT active** — development uses **Test OTP Mode** only. Production Indian SMS delivery requires integrating an SMS provider (e.g., MSG91/Twilio + TRAI DLT registration) via Supabase Send SMS Auth Hook in a later phase.
- **Interactive end-to-end email inbox confirmation & Dashboard-configured test phone OTP sign-in** were not executed automatically here because the Phone provider is currently disabled (`external_phone: false`) and free-tier email links require clicking an actual inbox message.
- **Product, inventory, cart, checkout, orders, payments, AI assistant, and maps** remain on Phase 1 / mock frontend state (strictly out of scope for Phase 2).
- **Development spend confirmed: ₹0 additional cost.**

## 6. Interactive Acceptance Audit Findings & Fixes

During the pre-merge interactive acceptance audit (on branch `feature/phase-2-auth-rbac`):

### Bugs Found & Fixed
1. **Email confirmation resume reset (`customer/register`):** Clicking a Supabase confirmation link reloaded `/auth/customer/register` and reset React state back to Step 1. Fixed by persisting **only non-sensitive** fields (`fullName`, `mobile`, `email`, `authMethod` — never password/OTP) in `sessionStorage` and resuming at Step 3 once `/api/auth/me` confirms a verified unprovisioned session.
2. **Wrong-role sign-in cleanup (`customer/login` & `owner/login`):** When a retailer attempted the customer portal (or vice versa), only `/api/auth/logout` ran. Now both server logout (`keepalive: true`), browser `supabase.auth.signOut({ scope: "local" })`, and `syncAuthenticatedAccount(null)` execute cleanly.
3. **Logout navigation race (`StoreContext.logout`):** Added `keepalive: true` on `POST /api/auth/logout` so the logout request completes even during immediate client navigation.
4. **First-admin bootstrap hardening:** Added [docs/bootstrap_first_admin.sql](file:///Users/zeeshan/shop/docs/bootstrap_first_admin.sql) requiring BOTH exact `auth.users.id` UUID and exact confirmed email (`email_confirmed_at IS NOT NULL`), refusing to run if any `'admin'` already exists, and failing cleanly on unreplaced placeholders. Safeguard assertions verified live against `apna-bazaar-development` (`0` pre-existing admin rows).

### Live Status of Interactive Browser Tests (Updated After Acceptance Check)
- **Dev server ready:** `http://localhost:3000` (and LAN mobile URL `http://10.103.75.130:3000`), verified serving all auth routes (`200` public, `/admin` → `307 /auth/customer/login?redirect=%2Fadmin`, protected APIs → `401`).
- **Isolated Playwright / Chromium:** **UNAVAILABLE locally** (`playwright` and `chromium` binaries are not installed, and `~/Library/Caches/ms-playwright` does not exist). Everyday Chrome remote debugging was intentionally **not** enabled per user preference.
- **Supabase Phone provider check (re-queried live — ENABLED):** `GET /auth/v1/settings` on `apna-bazaar-development` (`snobhkhoupiwhsntxvjp`) now reports **`"external_phone": true`** (`"external_email": true`, `"mailer_autoconfirm": false`, `"phone_autoconfirm": false`).
  - `POST /auth/v1/otp` for `+919800000001` → **`HTTP 200`** (test number active, zero SMS sent).
  - `POST /auth/v1/otp` for `+919800000002` → **`HTTP 200`** (test number active, zero SMS sent).
  - `POST /auth/v1/verify` with invalid OTP `000000` → **`HTTP 403 Token has expired or is invalid`** on both numbers.
  - Note: Fixed test OTP codes were **not** guessed, hardcoded, or logged; complete final sign-in verification directly in the browser/phone UI using your Dashboard-configured codes.

### Exact Interactive Acceptance Matrix
| Scenario | Status | Notes |
|---|---|---|
| All auth pages render cleanly on `localhost:3000` | **PASS** | All 10 public auth routes return `200` |
| Unauthenticated `/admin` redirect & protected API `401`s | **PASS** | Verified live (`307` and `401`) |
| Wrong password & invalid OTP rejection | **PASS** | Verified live against Supabase Auth |
| Supabase `external_phone: true` & both test OTP requests | **PASS** | `+919800000001` & `+919800000002` return `200`; invalid code returns `403` |
| First-admin bootstrap safeguard checks | **PASS** | Verified live SQL assertions (`0` admin rows) |
| Customer/Retailer DB provisioning & dup-email block | **PASS** | Verified live via Prisma (cleaned up) |
| Live RLS isolation & retailer self-approval block | **PASS** | Verified live in Phase 1 (`12/12` tests) |
| Browser OTP verification with fixed test codes + provisioning | **MANUAL CHECKLIST** | Enter your Dashboard-configured test codes in UI (never shared in chat) |
| Browser email signup, inbox confirm, login, logout, reset | **MANUAL CHECKLIST** | Playwright unavailable; run interactively in browser |
| Mobile (`390×844` / phone) & desktop (`1440×900`) visual QA | **MANUAL CHECKLIST** | Playwright unavailable; run on desktop + phone (`http://10.103.75.130:3000`) |

**Stopped after Phase 2.** Branch is **not** merged into `main`. Phase 3 has **not** started.


