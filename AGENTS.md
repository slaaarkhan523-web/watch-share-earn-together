<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Keep advertising eligibility and limits in a shared pure module with tests; all placements must apply VIP and admin switches consistently.
- AdMob uses only the Capacitor native SDK, with unit IDs read from app_public_settings and missing IDs producing no ad; Native feed slots are SDK-owned and App Open is startup-only. Android never calls Rewarded APIs or credits balances; legacy website verification stays isolated.
- Store VIP entitlements separately with admin-only writes, and reward completions with service-only atomic crediting; client input cannot establish paid eligibility.
- Direct messages use participant-scoped policies and bounded reads; conversations must not expose other users' private messages.
- Google sign-in always asks account selection. Website: managed Lovable helper. Android (isNativeApp): phone browser + PKCE helper via com.sidoo.app://auth/callback (no /~oauth in WebView).
- Mint coins only through claim_daily_streak and service-verified ad rewards; atomic server coin spending prevents forged boosts and never changes cash balances.
- Boost functions use authenticated RPCs and discovery views expose only currently active promotion expiry; expiry-based filtering avoids polling jobs and enforces one active boost per kind.
- Store creator rates in admin-only rate tables, never public settings or profiles; owner earning APIs return aggregates only to avoid exposing configured rates.
- Post earnings pages fetch ownership-scoped single-post aggregates; profile summaries remain bounded to avoid unbounded growth.
- Public clients read and subscribe only to the trigger-synchronized app_public_settings projection; app_settings reads remain admin-scoped so platform statistics never reach visitors.
- Admin: owner email (ADMIN_EMAIL, has_role) is the only Main Admin; sub-admins come from admin_permissions with scoped access, and their withdrawal approvals only move to pending_main_approval so money never leaves without the owner.
- Account deletion runs on the hosted /api/public/delete-account route (bearer token verified, account.server.ts) because the Android bundle has no server; the owner admin cannot self-delete.
- Engagement totals (likes/comments/saves/follows) are maintained by DB triggers and shares/views by RPCs; clients never write count columns.
- Earning unlock targets live in the admin-only-writable earning_requirements row; code defaults are fallbacks only.
- Referral eligibility is derived from joined_at plus 24 hours on every database read, with the unchanged strict 15-day last_active_at cutoff; this activates referrals without polling jobs or profile/video gates. Countdown UI uses the server fetch time and the existing overview refresh.
- Payout sources live in the service-only payout_sources table (API keys never returned to clients); approvals record the source name and transaction ID on the withdrawal so history keeps the old source.
- Social feeds use html.feed-snap, a 2px gap and downward-drag guard; account/feed-scoped caches retain playback for Back and clear deleted posts even off-feed. Fresh opens start newest; only active/upcoming media hold a src, preventing pull-to-refresh and keeping memory low.
- Keep For You media controls in FeedPlayback with media-event-driven progress and pause state; feed updates must respect explicit user pauses so engagement refreshes never restart playback.
- New videos: Bunny via /api/public/video-upload (bearer check, signs TUS, inserts row) keeps the key off phones; no Storage fallback.
- New photos: shrunk on the phone, then /api/public/photo-upload (bearer check) stores them on Bunny Storage and inserts the post with the CDN link in video_url; the storage password stays server-side and deleting the post deletes the photo. No Storage fallback.
- Payout error helper uses AI Gateway (openai/gpt-6-astra, streamed server-side) for Main Admin only and only explains; it never triggers payouts.
- Social alerts are generated by database insert triggers, with self/blocked-account suppression; clients may update only notification read state so alert content cannot be forged.
- Share and invite actions use the shared Sidoo payload helper; only the website adds a referral-code line to it (the Android app has no referral or invite feature, behind the @surface/signup slot); the Play Store URL never changes.
- Push: notifications insert trigger posts only the row id to /api/public/push-notify, which re-reads the row and sends once via OneSignal (pushed_at); the Capacitor app links devices with OneSignal.login(user id).
- Capacitor packaging uses a public-only dist produced after the TanStack build; keep deployable server output separate and retain the native Android project in source downloads.
- One codebase, two products chosen at build time (surface.config.ts, `@surface/*` alias): "app" = Android bundle (social only), "web" = hosted site (earnings + Coins + admin). Production builds exclude the other product's route files; app-reachable code must never import earning, admin, *.functions or *.server modules (surface-split test) and calls the database directly, since a static bundle cannot run server functions.
- Keep the owner's Firebase Android configuration in android/app/google-services.json and reuse existing Google Services Gradle declarations; Firebase configuration must not replace the managed app sign-in flow or alter Capacitor packaging.
- Chat deletes are per-side: delete_chat_message/delete_chat RPCs set hidden_by_sender/hidden_by_recipient and the messages SELECT policy hides those rows, so one person can never erase the other's copy; rows are removed only when both sides hid them. Only the sender can delete for everyone (delete_chat_message_for_everyone wipes text and photo and leaves a placeholder).
- Chat: only the recipient marks delivered/seen via mark_messages_delivered and mark_chat_read RPCs (no client UPDATE); legacy photos stay readable from private chat-photos; new attachments use Bunny Storage; online/typing use private Realtime topics and last seen only touch_chat_presence, so none can be forged.
- Blocks: RLS helpers is_blocked_by/is_blocked_from_video plus both discovery views. App loads only surface PROFILE_COLUMNS/SETTINGS_COLUMNS, no realtime; alert listeners filter on app_user_id.
- Avatars: private bucket, owner-only writes; everyone reads via hosted /api/public/avatar/<path>, never signed URLs.

- Voice chat adds fields only; use local SidooVoice Capacitor plugin for Android AAC, temporary IndexedDB drafts for failed uploads, hosted bearer-verified Bunny audio operations and recipient-only listen RPC. Existing deletion RPCs queue cleanup so per-side deletion cannot remove the other participant’s audio.

- Post limits use an atomic successful-insert ledger keyed by user, Asia/Karachi day and type, with private admin settings and an own-remaining RPC; deletion never restores allowance. PostgreSQL rule tests run in disposable PGlite, never real user accounts.
- Chat attachment completion/cancellation uses service-only ticket RPCs after bearer verification; queued cleanup preserves per-side media access. Shared modal media viewers retain origin position and forbid video play/mute icons.
- Images the Android app must show offline or at launch (the Sidoo logo) are bundled files imported from src/assets, never CDN asset pointers: the packaged app has no server to resolve those links. Media fit is decided by videoFit in playback-rules with MediaBackdrop as the shared fill.

- PostThumbnail is the shared grid/chat/failure thumbnail renderer; thumbnail extraction is browser-only, bounded and saves new post frames through an ownership-verified hosted endpoint. PostBrowser keeps automatic lists separate from Saved-only 15-item expansion.
- Stickers use an immutable hash-addressed Bunny registry, service-only upload reservations and private capped collections; shared files never enter chat/photo cleanup. Emoji data is bundled and lazy-loaded, and existing messages/comments gain only additive fields so old clients keep working.
