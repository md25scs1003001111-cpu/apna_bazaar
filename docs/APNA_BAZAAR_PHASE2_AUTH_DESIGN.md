# Apna Bazaar — Phase 2 Authentication, OTP & RBAC Design Document

> **Date:** 2026-12-30  
> **Branch:** `feature/phase-2-auth-rbac` (branched from Phase 1 checkpoint `3ecdab6`)  
> **Supabase Project:** `apna-bazaar-development` (`ap-south-1`, Free Tier, **₹0/month**)  
> **Scope:** Pre-implementation audit & architecture for real Supabase Auth, Email/Password, Test Phone OTP, Identity Linking, and RBAC.

---

## 1. Pre-Implementation Audit of Existing Auth

| Area | Current Implementation | Findings / Gaps |
|---|---|---|
| Entry / Role selection | [src/app/page.tsx](file:///Users/zeeshan/shop/src/app/page.tsx) | Segmented Customer / Kirana Partner tabs; links to `/auth/customer/*`, `/owner/login`, `/auth/retailer/register`. No backend session check. |
| Customer auth choice / login / register | [src/app/auth/customer/page.tsx](file:///Users/zeeshan/shop/src/app/auth/customer/page.tsx), [login/page.tsx](file:///Users/zeeshan/shop/src/app/auth/customer/login/page.tsx), [register/page.tsx](file:///Users/zeeshan/shop/src/app/auth/customer/register/page.tsx) | Mock password (accepts any 6+ chars), client-generated random `mockOtp` shown on screen, localStorage-only session inside `StoreContext`. |
| Retailer auth choice / login / register | [src/app/auth/retailer/page.tsx](file:///Users/zeeshan/shop/src/app/auth/retailer/page.tsx), [src/app/owner/login/page.tsx](file:///Users/zeeshan/shop/src/app/owner/login/page.tsx), [register/page.tsx](file:///Users/zeeshan/shop/src/app/auth/retailer/register/page.tsx) | Same mock OTP + identifier matching against `mockData.ts` in localStorage. Demo quick-fill switcher still present. |
| Admin console | [src/app/admin/page.tsx](file:///Users/zeeshan/shop/src/app/admin/page.tsx) | **Critical gap:** Completely unguarded client-side prototype simulator calling `updateRetailerApprovalStatus` on localStorage. Must be strictly gated by real server-side `admin` role check. |
| Client guard | [src/components/ui/RoleGuard.tsx](file:///Users/zeeshan/shop/src/components/ui/RoleGuard.tsx) | Checks `StoreContext.session.role` only (client-side UX helper; NOT a security boundary). |
| State & logout | [src/context/StoreContext.tsx](file:///Users/zeeshan/shop/src/context/StoreContext.tsx) | Stores `session` in localStorage (`loginCustomer`, `registerCustomer`, `loginRetailer`, `registerRetailer`, `logout`, `logoutOwner`). |
| Database schema | [prisma/schema.prisma](file:///Users/zeeshan/shop/prisma/schema.prisma) | Already Phase-2 ready: `users.auth_provider_id` (`@unique`), `users.phone` (`@unique`), `users.email` (`@unique`), `user_profiles`, `user_roles` (`@@unique([userId, role])`), `customer_profiles`, `retailer_profiles`, `retailers`, `stores`. Zero plaintext passwords or OTP columns. |
| RLS & helpers | [prisma/supabase_rls.sql](file:///Users/zeeshan/shop/prisma/supabase_rls.sql) | All 46 tables RLS-enabled; `app_private.current_app_user_id()`, `has_app_role()`, `owns_store()`, `current_customer_id()` map `auth.uid()::text = public.users.auth_provider_id`; `trg_stores_protect_admin_fields` prevents retailer self-approval. |

---

## 2. Live Supabase Free-Tier Auth Settings Check

Queried `GET /auth/v1/settings` on `apna-bazaar-development` (read-only):

- `disable_signup`: `false` (signups enabled)
- `external_email`: `true` (built-in email auth enabled, ₹0 free tier)
- `mailer_autoconfirm`: `false` (email verification required)
- `external_phone`: `false` (**must be enabled in Dashboard** with placeholder SMS credentials + test phone numbers/OTPs for ₹0 dev testing)
- `phone_autoconfirm`: `false`
- `sms_provider`: `twilio` (default; placeholder credentials work with test phone numbers — zero SMS sent, ₹0 cost)

**Free-tier email limit:** Supabase's built-in email service is intended for development/testing and enforces strict hourly send limits (no custom SMTP purchased). UI must clearly surface rate-limit and unverified-email messages without silently treating unverified emails as verified.

---

## 3. Supabase SSR & Next.js 16 Architecture

Because this project runs **Next.js `16.5.3`** with **`cacheComponents: true`**:

- **Proxy convention:** Next.js 16 uses [src/proxy.ts](file:///Users/zeeshan/shop/src/proxy.ts) (replaces deprecated `middleware.ts`), delegating to `updateSession()` in `src/lib/supabase/proxy.ts`.
  - Refreshes cookie-backed Supabase Auth tokens on each request via `supabase.auth.getClaims()`.
  - Never runs code between `createServerClient()` and `getClaims()`.
  - Applies optimistic redirects for unauthenticated access to sensitive routes (`/admin`), while **all authoritative auth & RBAC checks run in Server Components / Route Handlers** using `supabase.auth.getUser()` + PostgreSQL `user_roles`.
- **Three separate Supabase clients** (zero credential mixing):
  1. `src/lib/supabase/client.ts` — `createBrowserClient()` using public URL + publishable/anon key (Client Components only).
  2. `src/lib/supabase/server.ts` — `createServerClient()` using `cookies()` from `next/headers` (Server Components, Server Actions, Route Handlers).
  3. `src/lib/supabase/proxy.ts` — Edge/Node proxy session refresher updating `request.cookies` and `response.cookies`.
  4. `src/lib/supabase/admin.ts` — Optional server-only admin client (`import 'server-only'`) strictly gated behind `SUPABASE_SERVICE_ROLE_KEY` for trusted maintenance/test cleanup if present; never imported by client code or required for normal login/signup.
- **No custom tokens, passwords, or OTP storage:** All password hashing, token signing, refresh rotation, and OTP verification happen inside Supabase Auth.

---

## 4. Database Provisioning Strategy (Single Source of Truth)

**Decision:** Use **trusted server-side provisioning via Prisma** (`src/lib/auth/provisioning.ts`), **not** a Postgres `auth.users` trigger.

Why:
- Prevents duplicate profile creation mechanisms.
- Cleanly distinguishes **Customer** onboarding vs **Retailer** 8-step shop onboarding vs **returning login** (which **never** auto-creates a new account!).
- Runs idempotently inside `prisma.$transaction(...)` with `auth_provider_id = authUser.id`:
  - Upserts `public.users` + `public.user_profiles`.
  - Assigns **only** `'customer'` or `'retailer'` role — **never** `'admin'` (strict server-side allowlist).
  - For **Customer:** creates `customer_profiles` (`AB-CUS-*`) + optional initial `customer_addresses`.
  - For **Retailer:** creates `retailer_profiles` (`AB-RET-*`) + `retailers` (`PENDING_VERIFICATION`) + `stores` (`AB-SHOP-*`, `PENDING_VERIFICATION`, `is_mock_seed: false`).
  - Handles partial registration / retries safely (if `auth.users` exists without `public.users`, provisioning can be completed on authenticated callback/submit).
- **Schema changes required:** **None** (`0` breaking schema migrations needed for Phase 2!). Existing unique constraints (`users.auth_provider_id`, `users.email`, `users.phone`, `user_roles(user_id, role)`) and RLS policies already support everything.

---

## 5. Authentication Flows

### A. Email + Password
1. **Customer Signup** (`/api/auth/register/customer` or client `signUp` + `/api/auth/provision`):
   - `supabase.auth.signUp({ email, password, options: { emailRedirectTo: origin + '/auth/confirm', data: { pending_role: 'customer' } } })` — note: `user_metadata` is **never** trusted for authorization! Role assignment is enforced server-side in `public.user_roles`.
   - Duplicate email returns a clean conflict error (`409` / Supabase message).
   - Unverified email shows a clear "Check your email to confirm" state (never silently marked verified).
2. **Retailer Signup:** Same Supabase Auth signup + `/api/auth/provision/retailer` creating `retailer_profiles`, `retailers` (`PENDING_VERIFICATION`), and `stores` (`PENDING_VERIFICATION`).
3. **Login:** `supabase.auth.signInWithPassword({ email, password })` → fetches `/api/auth/me` → verifies user has the requested role in `public.user_roles` (does NOT auto-create missing profiles on login!).
4. **Confirm Email & Reset Callback:** [src/app/auth/confirm/route.ts](file:///Users/zeeshan/shop/src/app/auth/confirm/route.ts) exchanges `token_hash` (or PKCE `code`) via `supabase.auth.verifyOtp` / `exchangeCodeForSession`, redirects recovery flows to `/auth/reset-password`, and confirmed signups to `/home` or `/owner`.
5. **Forgot / Reset Password:** `/auth/forgot-password` calls `supabase.auth.resetPasswordForEmail(...)`; `/auth/reset-password` verifies authenticated recovery session and calls `supabase.auth.updateUser({ password })`.

### B. Mobile Number + OTP (`+91` E.164)
1. Normalizes Indian 10-digit input (`^[6-9]\d{9}$`) → `+91XXXXXXXXXX`.
2. **Request OTP:** `supabase.auth.signInWithOtp({ phone })` with client-side 60s resend cooldown + server/Supabase rate-limit error handling.
3. **Verify OTP:** `supabase.auth.verifyOtp({ phone, token, type: 'sms' })`.
4. **Zero hardcoded test OTPs:** No test code exists anywhere in frontend or repo code. Test phone numbers are configured only inside Supabase Dashboard.
5. **Honest mode label:** `NEXT_PUBLIC_PHONE_OTP_MODE=test` displays a clear **"Test OTP Mode — no real SMS sent"** notice (distinguished from future production Indian SMS provider via Supabase Send SMS Auth Hook / MSG91 / Twilio).

### C. Identity Linking & Duplicate Prevention
- **Never** auto-merge accounts based on unverified email or phone input.
- Adding a phone number to an email-authenticated account (or email to a phone-authenticated account) requires an **active verified session** (`POST /api/auth/link` using `supabase.auth.updateUser({ phone })` / `{ email }` + OTP/email verification).
- Duplicate `email` or `phone` collisions return clear HTTP `409` / Auth conflict errors and preserve existing accounts without transferring ownership.
- Recovery of split accounts requires manual admin support verification (documented for operations).

---

## 6. Role-Based Access Control (RBAC) Matrix

All server-side checks live in `src/lib/auth/guards.ts` (`requireAuth`, `requireRole`, `requireAdmin`, `requireApprovedOrOwnStore`) backed strictly by `supabase.auth.getUser()` + Prisma query on `public.user_roles`. Never trusts browser-sent roles, query params, or localStorage.

| Capability / Route | Unauth | Customer | Pending Retailer | Approved Retailer | Admin |
|---|---|---|---|---|---|
| Public catalogue & `/`, `/auth/*` | Allow | Allow (redirect prompt if wrong role) | Allow | Allow | Allow |
| `/api/auth/me`, `/api/auth/logout` | 401 | Own only | Own only | Own only | Own only |
| `/api/auth/provision/customer` | 401 | Idempotent own | 403 (role conflict) | 403 (role conflict) | 403 |
| `/api/auth/provision/retailer` | 401 | 403 (role conflict) | Idempotent own | Idempotent own | 403 |
| `/owner/*` data & mutations | 401 | 403 | Limited (status & own store only; hidden publicly) | Own store only | All |
| `/admin`, `/api/admin/**` | 401 / redirect | 403 | 403 | 403 | Allow |
| `stores.approval_status` update | 401 | 403 | 403 (DB trigger `42501`) | 403 (DB trigger `42501`) | Allow |
| `user_roles` grant/revoke `'admin'` | 401 | 403 | 403 | 403 | Allow (DB RLS) |

---

## 7. Security & Budget Constraints
- **₹0 additional spend:** Free-tier Supabase Auth email + test phone numbers only. Zero MSG91/Twilio/SMTP/paid add-ons.
- **Zero secrets in client JS:** Only `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_PHONE_OTP_MODE` are client-visible.
- **All auth state transitions preserve existing Stitch UI design** (green botanical glassmorphism, mobile touch targets, responsive layouts).
