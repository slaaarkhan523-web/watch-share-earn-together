# Sidoo — Creator Monetization System: Implementation Plan

Status: **PROPOSAL — nothing implemented.** No application code, schema or data is changed until this plan is approved.

---

## 1. What the existing app already is (verified by inspection)

| Area | Reality in the repo |
| --- | --- |
| Framework | TanStack Start (SSR via Nitro) + React + TypeScript + Vite |
| UI | Tailwind + shadcn/ui components in `src/components/ui`, TanStack Query, `sonner` toasts |
| Backend | Supabase: Postgres, Auth, Storage. Server functions via `createServerFn` + `requireSupabaseAuth` middleware (`src/lib/*.functions.ts`), service-role client in `src/lib/admin.server.ts` |
| Schema | Raw SQL migrations `drizzle/migrations/0000…0006` (SQL-first; `drizzle/schema.ts` is intentionally blank). Heavy use of RLS, `SECURITY DEFINER` RPCs and guard triggers |
| Routes | `src/routes/`: index (feed), upload, wallet, profile, search, chats, admin |
| Tests | `vitest`: `src/test/{ad-rules,admin-rules,app-routing,earning-unlock-rules}.test.ts` |

### Existing tables worth reusing
`profiles`, `videos`, `video_likes`, `video_comments`, `video_saves`, `follows`, `video_reports`,
`coin_transactions`, `creator_applications`, `withdraw_requests`, `notifications`, `app_settings`,
`admin_permissions`, `user_roles` (+ `has_role()`), `referrals`, `user_devices`,
`referral_watch_videos`, `ad_revenue_events`, `verified_ad_rewards`, `vip_memberships`, `messages`.

### Existing features to extend, not duplicate
- **`EarningCenter.tsx`** — already renders progress bars, referral list (active/inactive), referral link, cash figure, withdraw form. This becomes the Creator Monetization Dashboard.
- **`AdminPanel.tsx`** — section-based console (`dashboard/users/videos/withdraws/reports/settings/subadmins`) with `EarningControls`. Monetization Settings is added as a new section in this shell.
- **`creator_applications`** — already exists with status + snapshot columns. It is the application record; it needs a review flow, not a new table.
- **`admin_permissions`** — permission model for sub-admins already exists (`manage_users/manage_videos/manage_withdraws`); add `manage_monetization`.
- **`referrals` + `user_devices` + `claim_referral()`/`touch_user_activity()`** — referral identity, device dedupe and activity touch already exist.
- **`notifications`** — decision notifications reuse this table.
- **`ad_revenue_events` / `verified_ad_rewards`** — existing verified-ad plumbing to build real revenue on.

---

## 2. Honest gap analysis (what is wrong or missing today)

1. **Requirements are hardcoded twice.** `src/lib/earning-rules.ts` (`EARNING_UNLOCK_REQUIREMENTS`: 500/2000/10000/5) and SQL `earning_unlocked()` (same numbers, 15-day window). None of the requested values, and no account-age or original-video requirement exists at all.
2. **Statistics are client-trustable.** `VideoFeed.tsx` increments `videos.views_count` from the browser, and the RLS policy "Owners and admins can update videos" lets a creator write `views_count`/`likes_count` directly through the API. There is **no per-view event log**, so "eligible views", view windows and fraud exclusion are impossible today.
3. **Referral "activity" is a one-time action.** It is `watched_videos >= 3` plus a complete profile — not "open the app **and** publish an original public video **in every 15-day period**". Active/inactive is derived at read time in the UI; nothing is persisted or auto-updated.
4. **No original-vs-repost or public-vs-private concept.** `videos` has only `is_removed` and `moderation_status`.
5. **`creator_applications` is dead weight.** No submit UI, no server function, no admin review screen, no rejection reason, no notification, no duplicate-pending guard, no server-side eligibility re-check, no history view.
6. **No monetization settings, no audit log, no super-admin-only gate.**
7. **No creator earnings ledger** (pending/approved/paid), and `EarningCenter` promises "1,000 ad views = $1 (you $0.50)" — a fixed per-view payment, which your requirements explicitly forbid. `app_settings.admob_total_revenue_usd` is an admin-typed number, not provider-verified revenue.

---

## 3. Data model changes (new migration `0007`, additive only)

Nothing existing is dropped, renamed or re-created. All new columns are nullable or defaulted so current rows and features keep working.

### 3.1 `monetization_requirements` (versioned, effective-dated)
```
id uuid pk
version int unique
effective_from timestamptz        -- "future effective date" support
min_followers int
min_eligible_views int
views_period_days int             -- 0 = lifetime, 30 = rolling 30 days
min_likes int
min_active_referrals int
referral_inactivity_days int      -- default 15
min_account_age_days int          -- default 180
min_original_public_videos int    -- default 3
applications_enabled bool
review_mode text                  -- 'manual' | 'auto_approve'
reapply_after_days int
created_by uuid, created_at timestamptz
```
**Active set** = row with the greatest `effective_from <= now()`. Scheduling a future change is just an insert; nothing is mutated, so history is inherently preserved.
Seed row v1: `300 / 10000 / 30 / 2000 / 4 / 15 / 180 / 3`, applications enabled, manual review.

### 3.2 `monetization_payout_settings` (single row)
`revenue_share_percent numeric(5,2)`, `provider text`, `earnings_enabled bool`, `min_payout_usd numeric`, `updated_by`, `updated_at`.
Kept separate from eligibility so a rev-share change can never alter eligibility (and vice versa).

### 3.3 `monetization_audit_log` (append-only)
`id, actor_id, actor_email, action, entity, previous jsonb, next jsonb, changed_fields jsonb, created_at`.
`GRANT INSERT/SELECT` only through a `SECURITY DEFINER` function; no UPDATE/DELETE grants → tamper-resistant.

### 3.4 `video_view_events` (new — makes "eligible views" real)
`id, video_id, viewer_key text, user_id uuid null, created_at, is_eligible bool, reason text`,
unique `(video_id, viewer_key, view_date)`.
Views are only counted when inserted by a server RPC; the creator's own views, banned viewers and duplicate views are excluded.

### 3.5 `referral_activity_periods` (new — 15-day referral rule)
`referral_id, period_start date, period_end date, app_opened_at, qualifying_video_id, qualified_at, status ('active'|'inactive')`,
unique `(referral_id, period_start)`.

### 3.6 `creator_earnings_ledger` (new — wallet, no fake balances)
`id, user_id, source, external_ref unique, gross_usd, share_percent, net_usd, status ('pending'|'approved'|'paid'|'void'), period_start, period_end, created_at, approved_by, paid_at`.

### 3.7 Column additions to existing tables
- `videos`: `visibility text default 'public'`, `is_original bool default true`, `repost_of uuid null`, `eligible_views_count int default 0`.
- `creator_applications`: `requirement_version int`, `snapshot jsonb`, `rejection_reason text`, `decision_by uuid`, `decision_at timestamptz`; migrate `status` `'under_review' → 'pending'`; partial unique index **one pending application per user**.
- `referrals`: `status text default 'pending'`, `status_changed_at timestamptz`.
- `admin_permissions`: `manage_monetization bool default false`.
- `app_settings`: `monetization_provider_configured bool default false` (set only by a verified provider check, never by a form).

---

## 4. Server-side logic (single source of truth)

All authoritative in Postgres; the client only renders.

- `creator_monetization_status(p_user_id)` → jsonb: every metric, its required value, the requirement version used, per-requirement `{status: 'completed'|'in_progress'|'not_eligible', current, target, percent}`, `eligible`, `missing[]`.
- `record_video_view(p_video_id, p_viewer_key)` → inserts an eligible event with dedupe/rate limits and increments counters only when accepted.
- `refresh_referral_status()` → flips `referrals.status` from the current period row; called by trigger on qualifying video insert and on app-open touch.
- `submit_creator_application()` → re-checks eligibility server-side, stores the snapshot, refuses duplicates, sets `pending`.
- `review_creator_application(p_id, p_decision, p_reason)` → super-admin only; requires a reason on reject; writes the notification and sets `creator_status`/`is_creator_unlocked` on approve. **Never auto-activates.**
- `save_monetization_requirements(payload, p_effective_from)` → super-admin only; validates ranges, writes the version row **and** the audit entry in one transaction.
- `earning_unlocked()` is rewritten to read the active requirement set instead of literals (kept, same name, so nothing that calls it breaks).

**Server functions** (new `src/lib/monetization.functions.ts`, mirroring existing patterns):
`getMonetizationStatus`, `submitMonetizationApplication`, `getMyApplications`, `getMonetizationSettings`, `saveMonetizationSettings`, `getMonetizationAuditLog`, `listMonetizationApplications`, `reviewMonetizationApplication`.
Every one uses `requireSupabaseAuth`; admin ones additionally verify `has_role(...,'admin')` / `manage_monetization` server-side (never trusted from the client).

---

## 5. UI work (reuse, don't rebuild)

| Screen | Change |
| --- | --- |
| `EarningCenter.tsx` | Becomes the Creator Monetization Dashboard: 6 requirement rows with progress bars and Completed / In Progress / Not Eligible badges, remaining-requirement copy, active + inactive referral counts, `Apply for Monetization` button shown **only** when server says eligible, application status + history, and the current requirement version/effective date |
| New `MonetizationSettings.tsx` in admin console | All configurable values, Save + Cancel, "future effective date" picker, change-summary confirmation dialog before saving, inline audit-log table |
| Admin console | New `Monetization` section (applications list → approve/reject with required reason) + settings section gated by `manage_monetization` |
| `wallet.tsx` | Creator wallet panel: verified / pending / approved / paid + transaction history, empty state when no provider is configured |
| `EarningStatusBanner.tsx` | Copy updated to state plainly when monetization is not active because no advertising provider is configured |

Design language stays identical (same components, tokens, mobile-first cards).

---

## 6. Security & anti-fraud

- **Counters can no longer be written by clients.** Guard trigger blocks `views_count`/`likes_count`/`eligible_views_count` updates except from the RPCs (`guard_moderation_fields` pattern already in the repo).
- **Views**: server RPC only, dedupe per viewer+video+day, self-view exclusion, banned-viewer exclusion, per-session rate limit, separate `eligible_views_count`.
- **Likes/follows**: exclude banned accounts, block self-like/self-follow, existing unique constraints stay.
- **Referrals**: existing device dedupe (`user_devices`) + self-referral block, one credit per referred user (`referred_user_id UNIQUE` already), no credit when either party is banned, invitee must pass a minimum age before qualifying.
- **Applications**: eligibility recomputed on the server at submit time; a creator cannot apply by editing client state.
- **Admin routes**: super-admin check in SQL **and** in the server function; sub-admins need an explicit `manage_monetization` grant from the main admin, and can only read.
- **Audit**: append-only, actor + timestamp + before/after for every requirement change.
- **Privacy**: referral rows expose a masked handle and dates only — never email, phone, device or IP.

---

## 7. Real advertising revenue (no invented money)

- Earnings exist **only** as rows derived from a legitimate provider's verified data (AdMob rewarded SSV callback with signature verification, and/or AdMob reporting API), stored in `creator_earnings_ledger` with the provider reference id as a unique key.
- Calculation shown to the creator: `gross verified revenue × configurable share % = creator share`, per period. No fixed amount per view, no promised rate.
- `monetization_provider_configured` stays **false** until a real provider credential is present and verified → dashboard shows "Monetization inactive — advertising provider not configured", zero earnings, and no payout fields.
- The existing "1,000 ad views = $1" copy and the admin-typed revenue display are relabelled/removed so nothing fictional is presented as money.

---

## 8. Wallet & payouts (compliance-gated)

- Wallet shows totals derived from the ledger: verified / pending / approved / paid + history. No balance is ever fabricated; no balance without ledger rows.
- Payout requests are **disabled** until a compliant payment provider and verification process are configured. Until then, no bank/identity/payment fields are collected at all (today's withdraw form asks for account number/title — it stays behind the existing gate and is disabled when payouts are off).
- Age/identity/tax verification is delegated to the provider; the app never claims eligibility it cannot verify.

---

## 9. Staged implementation (each stage tested and reported separately)

| Stage | Content | Verification |
| --- | --- | --- |
| **0. Safety net** | Guard triggers so view/like counters cannot be written by clients; regression test that existing feed/upload/like still work | `npm test`, build, browser check of feed + like |
| **1. Config + audit** | Migration 0007 (requirements, payout settings, audit log), `save_monetization_requirements`, admin settings UI with Save/Cancel + confirmation + audit view | vitest on range validation/effective-date selection; SQL applied; admin save → audit row visible |
| **2. Metrics** | `video_view_events`, `record_video_view`, eligible-view counting, original/public flags, `creator_monetization_status` | Unit tests for eligibility + account age + view window; seeded DB assertions |
| **3. Referrals** | `referral_activity_periods`, 15-day rule, persisted active/inactive, reactivation, active vs inactive display | Tests at period boundaries: day 0/14/15/16, reactivation after new video, no-credit cases |
| **4. Dashboard** | Creator Monetization Dashboard on `EarningCenter`, statuses, remaining requirements, gated Apply button | Browser test: ineligible → no Apply button + clear gaps; eligible fixture → Apply visible |
| **5. Applications** | Submit + snapshot, admin review approve/reject (reason required), notifications, history | Tests: duplicate blocked, ineligible blocked, approve/reject flows, permission denial |
| **6. Revenue & wallet** | Ledger, configurable share, provider gate, wallet UI, relabel existing copy | Provider-verified path only; without credentials the "not configured" state is asserted |
| **7. Hardening** | Rate limits, abuse cases, full regression of existing features | `npm test`, build, security scan, browser pass over feed/upload/wallet/profile/admin |

Existing features are re-verified at every stage; nothing is removed to make a stage pass.

---

## 10. Prerequisites you need to provide

1. **Database access** — the sandbox has no Supabase credentials, so I cannot apply migrations or verify SQL behavior against your project. Either add `DATABASE_URL` (Postgres connection string) in **Settings → Environment variables**, or run each migration file yourself in the Supabase SQL editor and tell me when it is applied. Without this, DB-side logic ships unverified.
2. **Advertising provider** — AdMob account + server-side verification credentials (and/or reporting API key) before any revenue number can be real.
3. **Payout provider** — only needed to enable withdrawals; not needed for the rest of the system.

Note: your live Supabase REST endpoints returned 404 earlier (`/rest/v1/videos`, `/rest/v1/app_settings`), so data reads may already be failing in production — worth confirming before Stage 2.

---

## 11. Decisions I need from you

1. **Super Admin mapping**: I will treat the existing main admin (`user_roles` role `admin`) as Super Admin, and add a `manage_monetization` grant that only the main admin can give a sub-admin. OK?
2. **Views period**: default `30` rolling days for eligible views (matches the future 30-day target) or lifetime until you switch it? Your initial spec says "10,000 eligible video views" without a window.
3. **Original videos**: is "original" a creator-declared flag confirmed by moderation, or automatic (reject uploads that match an existing video hash)? I propose declared + admin-moderation override, flagged `is_original`.
4. **Existing hardcoded 500/2000/10000/5 unlock** — confirm it is replaced by the new configurable set (300/10000/2000/4 + age + videos) rather than kept as a second gate.
5. **Existing referral 500-coin reward** — keep it as-is alongside the new activity system, or pause it?

Approve or amend, and I will start with Stage 0 + Stage 1 only, then report results before continuing.
