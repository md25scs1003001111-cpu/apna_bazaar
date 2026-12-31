# Apna Bazaar — Customer ID + PIN Authentication Architecture & Migration Proposal (Rev 3.1)

> **Status:** Final Implementation-Ready Architecture Proposal (**Rev 3.1**) — awaiting explicit approval before starting **Phase 2B-1**.  
> **Date:** 2026-12-31  
> **Revision Note (Rev 3.1):** Tightened distributed lockout DoS protection (removed automatic account-wide hard lock), added DB-level normalized email/mobile uniqueness & concurrent `23505`/`P2002` conflict handling (verified against live `users` formats), made `PIN_PEPPER` mandatory in deployed environments, specified exact 7-day sliding idle + 30-day absolute session expiry math, and clarified console previews vs. real email provider launch acceptance gates.  
> **Repository Branch:** `feature/phase-2-auth-rbac` @ `9f7e392` (`main` untouched @ `3ecdab6`)  
> **Development Budget:** **₹0** (existing Supabase Free tier, PostgreSQL, Next.js 16, open-source tooling)  
> **Scope:** Customer authentication only. Retailer and Admin authentication remain on Supabase Auth + PostgreSQL RLS.

---

## 1. Executive Summary & Approved Direction

**Option B (Application-Managed Customer ID + 6-Digit PIN Auth, Supabase Auth retained for Retailers & Admins):**
- Customers register with **Full Name, Mobile Number (`+91`), Email Address, and a 6-digit numeric PIN** (no email/password login or SMS OTP required for ordinary customer login).
- Each new customer receives a permanent, immutable, sequential **6-digit Customer ID** starting at **`AB-CUS-873532`** (strictly next available value above the verified live max suffix `873531`; `126,468` six-digit IDs remain before natural expansion to 7 digits at `1000000`).
- Existing customers authenticate with **Customer ID + 6-digit PIN** via opaque DB-backed `HttpOnly` sessions (`ab_customer_session`), hashed with **Argon2id**.
- **Email is used solely for account recovery** (and must be verified before recovery is enabled).
- **Retailers and Administrators remain 100% on Supabase Auth** (`sb-<ref>-auth-token*` cookies + PostgreSQL RLS).
- **Zero** fake internal emails, **zero** hidden passwords, **zero** custom JWT signing secrets, **₹0** additional cost.

---

## 2. Current Architecture & Live Database Baseline (Verified Read-Only)

### 2.1 Existing Auth Stack
- **Identity Provider:** Supabase Auth (`@supabase/supabase-js@2.103.0`, `@supabase/ssr@0.10.2`) for all roles.
- **Session Refresh:** Next.js 16 [src/proxy.ts](file:///Users/zeeshan/shop/src/proxy.ts) → [src/lib/supabase/proxy.ts](file:///Users/zeeshan/shop/src/lib/supabase/proxy.ts) (`getClaims()` + Site URL callback forwarding to `/auth/confirm`).
- **Authoritative Guard:** [src/lib/auth/guards.ts](file:///Users/zeeshan/shop/src/lib/auth/guards.ts) calls `supabase.auth.getUser()` + Prisma lookup on `public.user_roles`.
- **Provisioning:** [src/lib/auth/provisioning.ts](file:///Users/zeeshan/shop/src/lib/auth/provisioning.ts) maps `auth.users.id` ↔ nullable `public.users.auth_provider_id`. Currently `generateCode("AB-CUS")` emits random 6-digit codes (`100000`–`999999`).
- **Marketplace State:** `/catalogue`, `/cart`, `/checkout`, `/orders`, `/lists`, `/stores`, and `/account` still run on `StoreContext` mock/localStorage state — making now the lowest-risk point to switch customer auth before Phase 3 backend wiring.

### 2.2 Live Development Database Snapshot (`apna-bazaar-development`)

| `customer_code` | Numeric Suffix | Account Type | Supabase Auth Linked | App Email / Auth Email Verified | App Phone / Auth Phone Verified | Addresses | Orders | Lists |
|---|---|---|---|---|---|---|---|---|
| `AB-CUS-100001` | `100001` | Mock seed | `false` | `true` / `false` | `true` / `false` | `2` | `6` | `2` |
| `AB-CUS-342597` | `342597` | **Real customer (phone)** | `true` | **`false` / `false`** | `true` / **`true`** | `1` | `0` | `0` |
| `AB-CUS-873531` | **`873531`** | **Real customer (email)** | `true` | **`true` / `true`** | `false` / `false` | `1` | `0` | `0` |

Other verified counts: `auth.users = 3` (`1` email confirmed, `1` phone confirmed, `1` unconfirmed phone/test row), `public.retailers = 5` (all `is_mock_seed = true`), `public.user_roles = { customer: 3, retailer: 5, admin: 0 }`.

---

## 3. Customer ID Generation & Immutability

### 3.1 Verified Sequence Starting Value
Read-only query across `public.customer_profiles`:
- Existing numeric suffixes: `100001`, `342597`, **`873531`** (all 6 digits).
- Actual maximum numeric suffix: **`873531`**.
- **Next available value (consistent 6-digit format):** **`873532`** (`AB-CUS-873532`).
- Headroom before 7-digit transition: `999999 - 873532 + 1 = 126,468` sequential 6-digit IDs. No unnecessary jump to 7 digits is made. If/when the sequence eventually passes `999999`, `AB-CUS-1000000` naturally remains valid without truncation.

### 3.2 Dynamic Initialization SQL (Design Specification — Not Yet Executed)
```sql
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
  -- Against current live data (max = 873531), initializes sequence to 873532 (is_called = false)
  PERFORM setval('public.customer_code_seq', v_next_val, false);
END $$;
```

### 3.3 Collision-Safe Allocation & DB-Level Immutability
1. **Existing `UNIQUE` constraint retained:** `customer_profiles_customer_code_key` on `public.customer_profiles(customer_code)`.
2. **Transaction-safe allocation (`allocateCustomerCode(tx)`):**
   - Executes `SELECT nextval('public.customer_code_seq')::text AS seq` and formats `` `AB-CUS-${seq}` ``.
   - Wrapped in a bounded retry loop (max 3 attempts) catching **only** PostgreSQL `23505` unique violation on `customer_code` in case an out-of-band row was inserted manually.
   - Note: PostgreSQL sequences are intentionally non-transactional (no lock contention across concurrent signups; a rolled-back registration may skip a number, which is normal and guarantees uniqueness without serialization bottlenecks).
3. **Immutability trigger (DB-level):**
   ```sql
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

   DROP TRIGGER IF EXISTS trg_customer_profiles_immutable_code ON public.customer_profiles;
   CREATE TRIGGER trg_customer_profiles_immutable_code
   BEFORE UPDATE ON public.customer_profiles
   FOR EACH ROW EXECUTE FUNCTION app_private.prevent_customer_code_change();
   ```
4. **Input normalization & validator:** Trim, uppercase, match `/^AB-CUS-\d{6,10}$/` (supports all existing and new 6-digit IDs plus natural 7+ digit growth past `999999`).

### 3.4 Normalized Email & Mobile Uniqueness (DB-Level + Race-Safe)
Application-level pre-checks are UX conveniences only and **cannot** prevent concurrent registration races. Uniqueness MUST be enforced inside PostgreSQL:

- **Live format verification (read-only on `apna-bazaar-development`):**
  - Emails: `7 / 7` non-null rows are distinct under `lower(trim(email))`.
  - Phones: `7 / 7` non-null rows are distinct under `right(regexp_replace(phone, '\D', '', 'g'), 10)` — however, `6` mock seed rows use formatted strings (e.g. `+91 98204 51290`) while `1` real customer row uses strict E.164 (`+91XXXXXXXXXX`).
  - Therefore, do **not** run a validating `CHECK` constraint blindly against existing mock seed rows without approval.
- **Canonical formats on all new/updated writes:**
  - **Email:** `trim().toLowerCase()` (RFC-basic check + max 254 chars).
  - **Mobile:** Indian E.164 `+91XXXXXXXXXX` (digits only, 10-digit body matching `/^[6-9]\d{9}$/`).
- **Database-level uniqueness protection (additive, safe against existing seed rows):**
  ```sql
  -- Case-insensitive unique email on users & customer_credentials
  CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower_unique
    ON public.users (lower(trim(email)))
    WHERE email IS NOT NULL;

  CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_credentials_recovery_email_lower_unique
    ON public.customer_credentials (lower(trim(recovery_email)))
    WHERE recovery_email IS NOT NULL;

  -- Digit-normalized phone uniqueness catches '+91 98450 11223' vs '+919845011223'
  CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone_last10_unique
    ON public.users (right(regexp_replace(phone, '\D', '', 'g'), 10))
    WHERE phone IS NOT NULL;

  -- Enforce strict E.164 format on all NEW/UPDATED rows without failing on existing seed rows
  ALTER TABLE public.users
    DROP CONSTRAINT IF EXISTS chk_users_phone_e164,
    ADD CONSTRAINT chk_users_phone_e164
      CHECK (phone IS NULL OR phone ~ '^\+91[6-9][0-9]{9}$') NOT VALID;
  ```
- **Concurrent conflict handling:** Wrap registration and migration writes inside `prisma.$transaction(...)`. Catch Prisma `P2002` / PostgreSQL `23505`, inspect the failing constraint/index name:
  - `idx_users_email_lower_unique`, `users_email_key`, `idx_customer_credentials_recovery_email_lower_unique` → return HTTP **`409`** (`"An account already exists with this email address."`) — **never** auto-merge.
  - `idx_users_phone_last10_unique`, `users_phone_key` → return HTTP **`409`** (`"An account already exists with this mobile number."`) — **never** auto-merge.
  - `customer_profiles_customer_code_key` → retry allocation up to 3 times with next `nextval('public.customer_code_seq')`.

---

## 4. Prisma Role, `BYPASSRLS` Truth & Security Boundaries

### 4.1 Verified `pg_roles` Inspection
| Role | `rolsuper` | `rolbypassrls` | Used By |
|---|---|---|---|
| `postgres` | `false` | **`true`** | **Prisma (`DATABASE_URL` `:6543` and `DIRECT_URL` `:5432`)** |
| `service_role` | `false` | **`true`** | Server-only Supabase admin client (`src/lib/supabase/admin.ts`) |
| `anon` | `false` | `false` | Unauthenticated PostgREST / Data API callers |
| `authenticated` | `false` | `false` | Supabase Auth JWT PostgREST callers |
| `authenticator` | `false` | `false` | PostgREST connection switcher |

### 4.2 Exact Security Implications (No Overclaiming)
- **RLS does NOT protect Prisma queries** executed as `postgres` because `rolbypassrls = true`.
- **RLS remains essential** for protecting all 46 existing tables + 4 new auth tables against direct external/browser access through Supabase's PostgREST Data API (`anon` / `authenticated`).
- **All 4 new auth tables** (`customer_credentials`, `customer_sessions`, `customer_action_tokens`, `customer_auth_attempts`) MUST have `ENABLE ROW LEVEL SECURITY` with **zero policies** and explicit `REVOKE ALL ... FROM anon, authenticated;`, so credentials, session hashes, and recovery tokens are completely unreachable through browser/PostgREST APIs.

### 4.3 Mandatory Server-Side Authorization (Data Access Layer)
1. **Strict identity source:**
   - Customer routes call `requireApiCustomer()`: validates `ab_customer_session` cookie → SHA-256 lookup in `customer_sessions` (`revoked_at IS NULL AND expires_at > now()`) → joins `users` (`is_active = true`), `user_roles` (contains `'customer'`), and `customer_profiles`. Returns `{ appUserId, customerProfileId, customerCode }`.
   - Never trust `customerId`, `userId`, `customerCode`, or `role` from request bodies, URL params, query strings, headers, or `localStorage`.
2. **Scoped Prisma queries:** Every customer read/update/delete MUST explicitly include `where: { customerId: auth.customerProfileId }` (or `userId: auth.appUserId` for notifications/tickets/AI conversations). Return `404` when a record is absent or belongs to another customer (prevents ID enumeration).
3. **Transactional ownership re-check:** Inside `prisma.$transaction(...)` for sensitive mutations (checkout, order cancel, address default switch, list edits, PIN changes), re-verify ownership against the authenticated identity before writing.
4. **Optional future defense-in-depth:** In Phase 3+, evaluate introducing a dedicated non-`BYPASSRLS` Postgres role for runtime Prisma queries or executing Supabase-Auth queries inside transaction-local `SET LOCAL ROLE authenticated`.

### 4.4 Retailer & Admin Supabase Auth Separation
- **Retailers** (`requireApiRole(["retailer"])`) and **Admins** (`requireApiAdmin()`) validate **Supabase Auth JWTs (`supabase.auth.getUser()`) + `public.user_roles` ONLY** — they **completely ignore** `ab_customer_session`.
- Existing store isolation (`app_private.owns_store`), retailer self-approval block (`trg_stores_protect_admin_fields`), and `/api/admin/stores/[id]/approval` + `/api/admin/roles` remain 100% untouched.
- If a browser carries an active Supabase Retailer/Admin cookie, Customer login refuses/prompts explicit sign-out before issuing `ab_customer_session` (zero role confusion).

---

## 5. Authentication & Recovery Flow Diagrams

### 5.1 New Customer Registration (`AB-CUS-873532+`)
```mermaid
sequenceDiagram
    participant C as Customer Browser
    participant API as POST /api/auth/customer/register
    participant DB as PostgreSQL (Prisma)
    participant MAIL as EmailAdapter

    C->>API: { fullName, mobile, email, pin }
    API->>API: Validate inputs + reject weak/trivial/phone-matching PINs
    API->>API: Argon2id hash PIN (per-user random salt + mandatory PIN_PEPPER in deployed envs)
    API->>DB: Check email & mobile uniqueness (409 on conflict; no auto-merge)
    API->>DB: TX: nextval('customer_code_seq') -> AB-CUS-873532<br/>Create users, user_profiles, user_roles('customer'),<br/>customer_profiles, customer_credentials (recovery_email_verified_at=NULL),<br/>customer_action_tokens ('email_verify', SHA-256 hash, +24h),<br/>customer_sessions (SHA-256 hash)
    API->>MAIL: Send email verification link (console preview in dev only)
    API-->>C: 201 + Set-Cookie: ab_customer_session (HttpOnly, SameSite=Lax, Secure in prod) + customerCode
```

### 5.2 Existing Customer Login (Customer ID + PIN)
```mermaid
sequenceDiagram
    participant C as Customer Browser
    participant API as POST /api/auth/customer/login
    participant DB as PostgreSQL (Prisma)

    C->>API: { customerCode, pin }
    API->>DB: Check IP rate limit + (ip_hash, customerCode) throttle + distributed lockout
    API->>DB: Lookup customer_profiles + customer_credentials by customer_code
    alt Unknown ID OR Invalid PIN OR Locked OR Inactive
        API->>API: Run dummy Argon2id verify if ID missing (constant latency)
        API->>DB: Record customer_auth_attempts (succeeded=false); update cooldown if threshold hit
        API-->>C: 401/429 generic non-enumerating error
    else Valid Argon2id PIN Match & Account Active
        API->>DB: Record attempt (succeeded=true), reset failed_attempts,<br/>create customer_sessions (SHA-256 of 32-byte random token)
        API-->>C: 200 + Set-Cookie: ab_customer_session (HttpOnly, SameSite=Lax, Secure in prod)
    end
```

### 5.3 Verified-Email PIN Recovery
```mermaid
sequenceDiagram
    participant C as Customer Browser
    participant API as Next.js Route Handlers
    participant DB as PostgreSQL (Prisma)
    participant MAIL as EmailAdapter

    C->>API: POST /api/auth/customer/forgot-pin { customerCode }
    API->>DB: Check IP/ID rate limits + recovery_email_verified_at IS NOT NULL
    alt Eligible
        API->>DB: TX: Invalidate prior unused 'pin_reset' tokens;<br/>insert SHA-256(token), target_email, expires_at = +15m
        API->>MAIL: Send /auth/customer/reset-pin?token=<RAW_TOKEN>
    end
    API-->>C: 200 ALWAYS generic (zero ID/email enumeration)

    C->>API: POST /api/auth/customer/reset-pin { token, newPin }
    API->>API: Validate newPin policy + Argon2id hash
    API->>DB: TX: Atomically UPDATE customer_action_tokens SET used_at=now()<br/>WHERE token_hash=SHA256(token) AND purpose='pin_reset'<br/>AND used_at IS NULL AND expires_at > now() RETURNING *
    API->>DB: Update pin_hash, clear failed_attempts,<br/>REVOKE ALL active customer_sessions for user
    API-->>C: 200 "PIN updated. Please sign in with your new PIN."
```

---

## 6. PIN Security, Pepper, Rate Limiting & Session Expiry

### 6.1 PIN Policy & Argon2id Hashing
- **PIN Policy:** Exactly **6 numeric digits** (`/^\d{6}$/` — 1,000,000 combinations vs. 10,000 for 4-digit). Reject repeated digits (`000000`–`999999`), ascending/descending runs (`123456`, `654321`, `012345`, `987654`, `234567`, etc.), common patterns (`112233`, `121212`, `000111`, `123123`, `102030`, `696969`), and digits matching the last 6 digits of the customer's mobile number.
- **Argon2id Parameters (`@node-rs/argon2`, MIT, prebuilt macOS ARM64 & Linux/Vercel binaries):**
  - `algorithm: 2` (`Argon2id`), `memoryCost: 19456` KiB (19 MiB), `timeCost: 2`, `parallelism: 1`, `outputLen: 32`, **automatic per-user cryptographically random salt**.
- **Mandatory Server-Only `PIN_PEPPER` (Deployed Environments):**
  - Pre-hash PIN input with `HMAC-SHA256(PIN_PEPPER, pin)` before passing to Argon2id.
  - **Deployed environments (`NODE_ENV === "production"` OR `VERCEL_ENV` is `"preview"`/`"production"`):** `PIN_PEPPER` is **mandatory** (minimum 32 random bytes / ≥ 43 base64url characters).
  - **Safe startup / call-time validation (`getPinPepper()` in server-only module):** Fails closed (throws immediately) if missing, blank, placeholder (`<...>`), or shorter than 32 bytes in deployed environments.
  - **Local development (`NODE_ENV !== "production"` and no `VERCEL_ENV`):** Require generating a local random `PIN_PEPPER` in `.env.local` (or emit a loud startup warning if using an explicit dev-only fallback — never silently run without pepper in staging/production!).
  - **Secret storage:** Store strictly in server-side env vars / host Secret Manager (never `NEXT_PUBLIC_`, never committed to Git, never stored in PostgreSQL, never printed in logs or errors).
  - **Rotation readiness:** Store `pin_pepper_version INT NOT NULL DEFAULT 1` on `customer_credentials` so future pepper rotation can verify against `PIN_PEPPER_PREVIOUS` and lazily re-hash on next successful login without locking users out.
- **Constant-time & Anti-Enumeration:** Run dummy Argon2id verify when `customer_code` is not found; compare session/token hashes with strict equality against DB SHA-256 hex digest (or `crypto.timingSafeEqual` for HMACs). Unknown ID and wrong PIN return identical `401` JSON.

### 6.2 Rate Limiting & Distributed Lockout DoS Protection (No Naive Account-Wide Hard Lock)
Because Customer IDs (`AB-CUS-873532+`) are non-secret and semi-sequential, an **automatic account-wide hard lock** triggered by failed attempts across multiple IPs lets an attacker deliberately lock out a legitimate customer indefinitely. Therefore:

1. **Primary control — Per-IP & Per-`(ip_hash, customer_code)` exponential throttling (IP-scoped ONLY):**
   - Same `(ip_hash, customer_code)`: **5 failures → 5m**, **10 failures → 15m**, **20 failures → 1h** cooldown **for that IP only** (the legitimate customer on another IP/mobile network is **not** blocked!).
   - Global per-`ip_hash`: max **20 login attempts / 15 min** across all IDs, **5 `forgot-pin` / hour**, **5 `register` / hour**.
2. **Distributed multi-IP attack detection (Risk Signal — NO blind hard lockout):**
   - Triggered when **≥ 15 failures** occur for the same `customer_code` from **≥ 3 distinct `ip_hash` values** in 1 hour.
   - **Actions taken (DoS-safe):**
     - Log a security event and (if recovery email verified & real provider active) send a rate-limited alert email (`max 1 / 6h`).
     - Apply progressive delay + **step-up friction for *unknown* IPs only** (e.g., optional free-tier Cloudflare Turnstile CAPTCHA or verified-email one-time unlock link in production) — **never** permanently or blindly lock out the legitimate customer's known/previously-successful IP or existing active sessions.
   - Verified-email PIN reset immediately clears per-account failed counters and revokes old sessions.
3. **Explicit Security Trade-Off (Honest Disclosure):**
   - Avoiding a hard account-wide lockout eliminates easy DoS against known Customer IDs, **at the cost** of allowing a well-funded botnet with thousands of unique residential IPs to make more total guesses against a 6-digit PIN (`10^6` space).
   - **Mitigating controls:** Argon2id CPU/memory cost (limits server-side guessing throughput), strict per-IP limits, unknown-IP step-up friction / CAPTCHA in production, and option to enforce 8-digit PIN or optional 2FA/passkey if Apna Bazaar grows into high-value wallet/credit flows.
4. **Privacy-Safe IP Hashing:** `HMAC-SHA256(IP_HASH_SECRET, clientIp)` — never store raw IPs. (`IP_HASH_SECRET` is likewise mandatory ≥ 32 random bytes in deployed environments.)

### 6.3 Exact Session Expiry, Sliding Idle Window & Non-Revival Rules
Every row in `customer_sessions` stores **both**:
- `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT now()`) — immutable session creation timestamp `t0`.
- `expires_at` (`TIMESTAMPTZ NOT NULL`) — **7-day sliding idle expiry**, initialized to `t0 + interval '7 days'`.
- `absolute_expires_at` (`TIMESTAMPTZ NOT NULL`) — **30-day hard ceiling**, initialized to `t0 + interval '30 days'` (never extended!).

**Validation predicate (every authenticated request):**
- Valid **if and only if:** `revoked_at IS NULL AND now() < expires_at AND now() < absolute_expires_at`.
- **Revoked or expired sessions are NEVER revived.** Any request presenting a session where `revoked_at IS NOT NULL`, `now() >= expires_at`, or `now() >= absolute_expires_at` receives `401` and clears the `ab_customer_session` cookie.

**Throttled sliding idle renewal (activity only — capped at 30 days from creation):**
- Update at most once every 5 minutes (`now() - last_seen_at >= interval '5 minutes'`) to avoid write amplification:
  ```sql
  UPDATE public.customer_sessions
  SET
    last_seen_at = now(),
    expires_at   = LEAST(now() + interval '7 days', absolute_expires_at)
  WHERE id = $1
    AND revoked_at IS NULL
    AND now() < expires_at
    AND now() < absolute_expires_at
  RETURNING expires_at, absolute_expires_at;
  ```
- **Example:** If created on Day 0, `absolute_expires_at` = Day 30. Active use on Day 26 sets `expires_at = LEAST(Day 33, Day 30) = Day 30`. Active use on Day 30+ fails with `401` — the customer must re-authenticate with Customer ID + PIN.
- **Cookie `Max-Age`:** Set on issuance/renewal to `Math.max(0, Math.floor((Math.min(expiresAt.getTime(), absoluteExpiresAt.getTime()) - Date.now()) / 1000))`.
- **Cookies & CSRF:** `ab_customer_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` when `NODE_ENV === "production"` — false only on local HTTP dev / LAN IP). Verify `Origin` / `Referer` header matches app origin on all state-changing `POST`/`PATCH`/`DELETE` customer auth endpoints. Immediate revocation on logout, PIN reset, or admin revoke.

---

## 7. Email Recovery Design & Honest ₹0 Limitations

Supabase Auth's built-in emailer **cannot** send custom application emails. All customer verification and recovery emails go through `src/lib/email/sendEmail.ts` (`EmailAdapter`):

| Mode | Behaviour | Real Inbox Delivery? | Cost |
|---|---|---|---|
| **Local dev (`EMAIL_PROVIDER=console`, `NODE_ENV !== "production"`)** | Prints `[DEV EMAIL PREVIEW — NOT SENT]` strictly to the **local dev server terminal**. Never returned in HTTP responses. UI honestly states no real email was sent. | **NO** | **₹0** |
| **Free-tier provider (`resend` / `brevo` / `smtp`)** | Calls external API. **Resend Free (3k/mo, 100/day):** sandbox sends *only* to the account owner's email until a custom domain is verified. **Brevo Free (300/day):** requires sender verification; shared IP may hit spam without custom domain + DKIM/DMARC. **Gmail SMTP:** dev/personal only, not production-safe. | **Only when provider conditions are met** | **₹0** |
| **Production** | Custom domain + SPF/DKIM/DMARC + verified transactional provider. **`EMAIL_PROVIDER=console` MUST throw/fail closed when `NODE_ENV === "production"`.** | **YES** | Domain (~₹700–1,000/yr) + provider tier |

**Console preview disclaimer:** Local `EMAIL_PROVIDER=console` previews **do NOT establish successful email delivery, inbox placement, SPF/DKIM/DMARC alignment, link rewriting safety, or mobile email-app compatibility.** They validate only token generation, DB hashing, and redemption logic.

**Required Real-Provider Integration & Pre-Launch Acceptance Gates (Before Production Launch):**
1. Integrate a real transactional email provider (`resend` / `brevo` / `ses`) behind `EmailAdapter`, with fail-closed error handling if the provider returns an error or times out (never swallow failures or report fake success!).
2. Verify a dedicated custom sending domain with **SPF, DKIM, and DMARC** records configured.
3. Pass **end-to-end mailbox acceptance tests** against real external mailboxes (e.g., Gmail, Outlook, mobile email client):
   - Signup verification email actually lands in inbox (not spam/bounced), link verifies cleanly, and `recovery_email_verified_at` updates.
   - `forgot-pin` recovery link arrives within acceptable latency, opens `/auth/customer/reset-pin`, sets new PIN, revokes all old sessions, and rejects replay.
   - Expired (`> 15m` / `> 24h`) and superseded recovery links show clear failure UX.
   - Provider outage/bounce produces honest user-facing retry guidance without leaking raw tokens into logs or JSON responses.

**Token Guarantees:** `crypto.randomBytes(32).toString("base64url")`, SHA-256 hash stored only, `24h` (`email_verify`) / `15m` (`pin_reset`), atomic single-use `UPDATE ... WHERE used_at IS NULL AND expires_at > now()`, prior unused tokens invalidated on reissue, bound to `target_email`, verified `recovery_email_verified_at IS NOT NULL` required for `pin_reset`, all existing `customer_sessions` revoked after successful reset.

---

## 8. Existing Customer Migration Strategy (Zero Data Loss)

No database records are deleted, reset, or automatically merged.

1. **`AB-CUS-873531` (real customer — verified email, no phone, `1` address, `0` orders):**
   - One-time bridge at `/auth/customer/migrate-pin` → verify live Supabase Auth email+password session (`supabase.auth.getUser()`, confirms `email_confirmed_at IS NOT NULL` and `users.auth_provider_id === authUser.id`).
   - Customer sets a 6-digit PIN (+ optional/required mobile validated for uniqueness).
   - Server writes `customer_credentials` with `recovery_email` = verified Supabase email and `recovery_email_verified_at` = Supabase `email_confirmed_at`.
   - Issues `ab_customer_session`; preserves `AB-CUS-873531`, UUID, address, and archival `auth_provider_id`.
2. **`AB-CUS-342597` (real customer — verified phone, NO email, `1` address, `0` orders):**
   - One-time bridge at `/auth/customer/migrate-pin` → verify live Supabase Phone OTP session (`phone_confirmed_at IS NOT NULL` and `users.auth_provider_id === authUser.id`).
   - Customer sets a 6-digit PIN **and** enters a recovery email address.
   - Server writes `customer_credentials` with `recovery_email_verified_at = NULL` (Forgot PIN **disabled** until the `email_verify` token link is clicked!).
   - Issues `ab_customer_session`; preserves `AB-CUS-342597`, verified phone, UUID, address, and archival `auth_provider_id`.
3. **`AB-CUS-100001` (mock seed — `2` addresses, `6` orders, `2` lists):**
   - Remains untouched with **no** `customer_credentials` row (strictly non-loginable; no weak default PIN).
4. **Unlinked `auth.users` row (1 unconfirmed phone test row):** Untouched; no orphan profile created.
5. **Duplicate conflicts:** Reject automatic merging (`409`); require manual verified admin support handling.
6. **Supabase Auth retention:** Do **not** delete any `auth.users` rows during migration; hide `/auth/customer/migrate-pin` only after both real customers confirm migration.

---

## 9. Exact Schema & API Changes

### 9.1 Prisma Schema Additions (`prisma/schema.prisma`)
- `enum CustomerTokenPurpose { email_verify pin_reset }`
- `model CustomerCredential` (`customer_credentials`): `id`, `userId` (`@unique`), `customerProfileId` (`@unique`), `pinHash`, `pinAlgorithm` (`"argon2id"`), `pinPepperVersion` (`Int @default(1)`), `pinUpdatedAt`, `recoveryEmail`, `recoveryEmailVerifiedAt`, `failedAttempts`, `lastFailedAt`, `createdAt`, `updatedAt`.
- `model CustomerSession` (`customer_sessions`): `id`, `userId`, `customerProfileId`, `tokenHash` (`@unique`), `expiresAt` (7-day sliding idle), `absoluteExpiresAt` (30-day hard ceiling), `lastSeenAt`, `revokedAt`, `revokedReason`, `ipHash`, `userAgent`, `createdAt`.
- `model CustomerActionToken` (`customer_action_tokens`): `id`, `userId`, `customerProfileId`, `purpose`, `tokenHash` (`@unique`), `targetEmail`, `expiresAt`, `usedAt`, `createdAt`.
- `model CustomerAuthAttempt` (`customer_auth_attempts`): `id`, `customerCode`, `ipHash`, `action`, `succeeded`, `createdAt`.
- Indexes: `customer_sessions(customer_profile_id, revoked_at)`, `(expires_at)`; `customer_action_tokens(user_id, purpose, used_at)`; `customer_auth_attempts(ip_hash, customer_code, action, created_at DESC)`, `(ip_hash, action, created_at DESC)`, `(customer_code, action, created_at DESC)`.

### 9.2 API Route Matrix
| Method & Route | Auth Guard | Purpose |
|---|---|---|
| `POST /api/auth/customer/register` | Public (IP rate-limited) | Validate inputs + 6-digit PIN, allocate `AB-CUS-873532+`, Argon2id hash, create `email_verify` token, issue `ab_customer_session`. |
| `POST /api/auth/customer/login` | Public (two-tier rate-limited) | Constant-time Argon2id verify, DoS-safe throttle, issue `ab_customer_session`. Refuse if active Retailer/Admin Supabase session exists. |
| `POST /api/auth/customer/verify-email` | Public (`token`) | Atomic single-use verify of `email_verify` token → sets `recovery_email_verified_at` & `users.is_verified = true`. |
| `POST /api/auth/customer/resend-verification` | `requireApiCustomer()` | Cooldown-limited reissue of `email_verify` token. |
| `POST /api/auth/customer/forgot-pin` | Public (rate-limited) | Generic `200` always; issues `pin_reset` token only when `recovery_email_verified_at IS NOT NULL`. |
| `POST /api/auth/customer/reset-pin` | Public (`token`) | Atomic single-use consume → Argon2id new PIN, clears lockouts, revokes all `customer_sessions`. |
| `POST /api/auth/customer/change-pin` | `requireApiCustomer()` | Verifies current PIN → updates hash, revokes other sessions. |
| `POST /api/auth/customer/migrate-pin` | Verified legacy Supabase session | One-time non-destructive setup for `AB-CUS-873531` / `AB-CUS-342597`. |
| `GET /api/auth/me` *(updated)* | Dual-check (isolated) | Resolves `ab_customer_session` (`authSource: "customer_pin"`) OR Supabase Auth (`authSource: "supabase"`). |
| `POST /api/auth/logout` *(updated)* | Any active session | Revokes `customer_sessions` + clears `ab_customer_session` AND/OR Supabase `signOut({ scope: "local" })`. |
| `/api/retailer/**`, `/api/admin/**` | Supabase Auth **ONLY** | Unchanged; ignores `ab_customer_session`. |

### 9.3 Marketplace Ownership Mapping (Phase 3+)
- Public reads (no auth): `APPROVED` stores, catalogue, categories, brands, price comparison (omitting `purchase_cost_paise`).
- Customer-scoped writes/reads (strictly `where: { customerId: auth.customerProfileId }` via `requireApiCustomer()`): profile, addresses, cart, checkout/orders, order history, favourites, shopping lists, notifications (`userId = auth.appUserId AND role = 'customer'`), future Web Push subscriptions.

---

## 10. Migration Order, Test Cases, Phases & Rollback

### 10.1 Database Migration Order
1. Confirm `npx prisma migrate status` is clean (`000001_init` applied).
2. Add the 1 enum + 4 models to `prisma/schema.prisma`.
3. Run `npx prisma migrate dev --create-only --name add_customer_id_pin_auth` and review SQL.
4. Append `customer_code_seq` dynamic init (`873532`), `app_private.prevent_customer_code_change()` trigger, normalized unique indexes (`idx_users_email_lower_unique`, `idx_customer_credentials_recovery_email_lower_unique`, `idx_users_phone_last10_unique`, `chk_users_phone_e164 NOT VALID`), `ENABLE ROW LEVEL SECURITY` on all 4 new tables, and `REVOKE ALL ... FROM anon, authenticated`.
5. Apply with `npx prisma migrate deploy` (never `db push` or `migrate reset`).
6. Update `prisma/supabase_rls.sql` snapshot and verify **Supabase Security Advisors** reports `0` errors and `0` warnings.

### 10.2 Acceptance Security Tests
1. `anon` & `authenticated` denied `SELECT`/`INSERT`/`UPDATE`/`DELETE` (`42501`) on all 4 new tables.
2. `UPDATE customer_profiles SET customer_code = ...` fails with `42501`.
3. First new registration allocates **`AB-CUS-873532`**; parallel registrations never collide.
4. Weak/repeated/sequential/phone-matching/non-6-digit PINs rejected (`400`); stored hash starts with `$argon2id$`.
5. Unknown ID vs. wrong PIN return identical `401`; `forgot-pin` returns identical `200` for unknown, unverified, and verified IDs.
6. 5 failures from IP A throttle IP A (`429`) while IP B still logs in with correct PIN; ≥15 failures across ≥3 IPs triggers risk signal/step-up friction **without** blocking legitimate existing session or hard-locking the real customer.
7. Concurrent registrations with the same email (different casing) or same mobile (formatted vs. E.164) result in exactly 1 success and `409` on the rival request (DB `23505`/`P2002`).
8. Session expiry math: activity on Day 26 caps `expires_at` at `absolute_expires_at` (Day 30); expired or revoked sessions return `401` and are never revived.
9. Missing/short `PIN_PEPPER` (or `IP_HASH_SECRET`) with `NODE_ENV=production` or `VERCEL_ENV` set throws/fails closed at startup.
10. Concurrent/replayed `email_verify` and `pin_reset` tokens succeed at most once; expired tokens fail.
11. `logout` and `reset-pin` immediately revoke DB session rows; replayed old cookie returns `401`.
12. `ab_customer_session` cannot access `/api/retailer/stores`, `/api/admin/stores`, `/api/admin/roles`, or `/admin`; Retailer/Admin Supabase Auth continues working.
13. `EMAIL_PROVIDER=console` with `NODE_ENV=production` throws cleanly (fail closed).
14. Responsive QA on mobile (`360px`–`430px`, `inputMode="numeric"`) and desktop (`1440px`).

### 10.3 Implementation Phases & Branch Strategy
- Keep `main` at **`3ecdab6`** and `feature/phase-2-auth-rbac` at **`9f7e392`**.
- Create **`feature/phase-2b-customer-pin`** from `9f7e392`:
  - **2B-1:** Prisma additive schema + migration + sequence (`873532`) + trigger + RLS revokes + Argon2id/token/rate-limit helpers + `EmailAdapter` + unit tests.
  - **2B-2:** All Customer ID + PIN APIs, `requireApiCustomer()`, dual `/api/auth/me` & `/api/auth/logout`, security tests.
  - **2B-3:** Customer auth UI pages (`/auth/customer/*`, `forgot-pin`, `reset-pin`, `verify-email`, `migrate-pin`) preserving Stitch design.
  - **2B-4:** Non-destructive migration of `AB-CUS-873531` & `AB-CUS-342597`, full regression + mobile/desktop QA, Security Advisors check.

### 10.4 Rollback Plan (Zero Data Loss)
1. Redeploy/checkout `feature/phase-2-auth-rbac` (`9f7e392`) — all existing tables, `auth.users`, and `users.auth_provider_id` remain intact.
2. Keep the 4 additive tables in place during rollback (never `DROP` without explicit approval & export).
3. Emergency session kill-switch: `UPDATE public.customer_sessions SET revoked_at = now(), revoked_reason = 'admin_revoke' WHERE revoked_at IS NULL;`.

---

## 11. Cost Estimate (Strict ₹0 Budget)
| Component | Choice | Cost |
|---|---|---|
| PostgreSQL, sequence, RLS, sessions, rate-limit table | Existing Supabase Free (`apna-bazaar-development`) | **₹0** |
| Retailer & Admin auth | Existing Supabase Auth Free tier | **₹0** |
| PIN hashing | `@node-rs/argon2` (MIT open-source) | **₹0** |
| Local dev email previews | Terminal `console` `EmailAdapter` | **₹0** |
| Optional free-tier staging email | Resend Free / Brevo Free (subject to Section 7 limits) | **₹0** |
| **Total Development Cost** | | **₹0** |
