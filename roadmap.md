# Sidoo coins, boosts, and cash earning

- [x] Remove coin-to-cash conversion and legacy withdrawal paths, preserving old records.
- [x] Remove all watch/like/comment/share/upload/referral coin bonuses, preserving balances.
- [x] Add claim-only streak rewards and service-only verified 50-coin ad crediting, maximum 10 per day.
- [x] Add atomic coin-funded profile/post boosts, cancellation, expiry badges, and discovery ranking.
- [x] Add private global/per-user future-ad rates and owner-only per-post earning totals.
- [x] Connect cash-only wallet, creator progress, activity/referrals, and admin controls in the existing design.
- [x] Verify 30 rule tests and For You/Search/Chats/Profile in the browser; fix build errors.
- [ ] Live purchase/claim/admin-save checks were not run: test-account creation was declined, and existing balances/settings are left untouched.
- [x] Request publishing after checks; deployment completion is not yet confirmed. Creator and platform shares remain equal for all future verified ads.
- [x] Restrict platform statistics to admins while preserving public display settings and live updates; verify anonymous API denial, 32 tests, public pages, and no critical security scan findings.
- [ ] Native AdMob SDK, database-fed banner/interstitial/rewarded placements and signed SSV crediting are implemented; user must sync the Capacitor plugin, add the application ID and SSV URL, publish, rebuild and test on a phone.

# Sidoo branding, sharing and notifications
- [ ] Exact logo, black splash and 512x512 icon: awaiting the missing image upload.
- [x] OneSignal push: server sending + Capacitor app code done; onesignal-cordova-plugin is a project dependency; the owner runs npx cap sync android and rebuilds.
- [x] Add persistent social alerts, a home bell and live private notification list; rollback tests passed for message/like/comment/follow, self-action and block suppression.
- [x] Use the specified Play Store link and share text; preserve referral code in invites. Verified with the signed-in owner.
- [x] Check changed screens and tests: home bell, private list, mobile invite and Main Admin announcement/history; 45 unit tests passed and build OK. No real broadcast or device push was sent.

# Referral activation update
- [x] Replace profile/video activation gates with automatic 24-hour eligibility, preserving the 15-day inactivity boundary.
- [x] Add countdowns and update referral guidance; 62 tests pass and live signed-in Wallet countdowns plus Help Centre checked on desktop/mobile.

# Capacitor Android fresh-download repair
- [x] Add fixed Capacitor identity, Capacitor 9 CLI/Android packages, and a public-only dist/index.html build step.
- [x] Generate and retain the configured Android platform with SDK setup instructions.
- [x] Verify npm install, npm run build, and npx cap sync android from a clean source copy; dist/index.html and synced Android assets confirmed, no server files packaged. Two packaging regression tests pass; no UI or app-logic changes.

# Firebase Android configuration
- [x] Place the owner-supplied google-services.json in android/app; its package matches com.sidoo.app and both existing Google Services Gradle declarations remain unchanged.
- [x] Verify exact file copy, matching Android package, required Firebase fields and existing plugin declarations; both packaging regression tests pass and build checks report OK.
- [ ] Actual Firebase connectivity and Google Login on Android require a signed device build; web and Android sign-in remain on existing Lovable Cloud authentication, not Firebase Authentication. The uploaded file contains no OAuth clients.

# Android app and website split (Play policy)
- [x] Build-time split: Android bundle has only feed, post, like, comment, follow, profile, chat, search, notifications, settings, help, legal and Coins; website has only Earning Dashboard, Earning Rules and Admin Panel. Same database and accounts.
- [x] Coins, boosts and app-open tracking call the database directly so they work in the packaged app; account deletion uses a hosted endpoint.
- [x] 13+ age gate on every sign-in path, notification reason prompt, Report + Block in chats, withdrawal alerts kept off the phone, brand name removed from share text, music field removed from upload.
- [x] Verified: 86 tests; clean Android build searched for earning/wallet/withdraw/cash/payout/admin wording (only sign-in library and ad library internals match); every app and website screen checked in a browser.
- [ ] Not checkable here: real account deletion, boost purchase and Google sign-in inside the installed Android app; needs a phone test after publishing the website.
- [ ] Offered, not built: enforce Block in the database so a blocked person cannot send chat messages at all.

# Coins moved to the website
- [x] Coins screen, balance, streak claim and boost buying removed from the Android app; website gained a Coins page with streaks, profile boost and post boosts.
- [ ] Not checkable here: claiming a streak and buying a boost with a real signed-in account on the published website.

# Android AdMob update
- [x] Replace active App, Banner, Interstitial and Native IDs; clear and disable Rewarded.
- [x] Add Native slots after every five videos and a startup-only App Open placement; keep existing Banner/Interstitial system.
- [x] All 103 tests pass, including five-video insertion, SDK calls, VIP/switch exclusions, startup cutoff and slot lifecycle; typecheck clean. Browser checked social navigation only, not native delivery.
- [ ] Live delivery requires a freshly synced Android build on a physical test device; unavailable in this sandbox.

# Profile photos, lists and comments
- [x] Make uploaded profile photos visible to everyone through stable public URLs; the workspace blocks public buckets.
- [x] Verify photos on the feed, comments, search and profiles, plus tappable Followers, Following and Likes lists.
- [x] Verify live comments and deletion by the comment author or video owner; add regression tests.
- [x] Run the full tests, code checks and browser checks, then save the finished version.

# Upload screen and Bunny upload fix
- [x] One "Upload" button, then Text, Photo, Video; pickers open in one tap; resumable upload with exact Bunny errors, percent progress and automatic retry. Verified with a real upload to Bunny through a dropped connection; 153 tests pass.
- [x] Owner chose text and photo posts mixed into For You alongside videos; publishing and mixed-feed changes are saved.
- [x] Verify text/photo publishing and mixed-feed reload in the Android-version browser with intercepted sample data; existing video loads with sound enabled. All 163 tests pass, including owner-folder uploads, failure cleanup and Android isolation; code checks pass and the photo-file constraint is deployed. No real posts were created and no physical phone was tested.

# Slow-network playback and reliable uploads
- [x] Low-start adaptive HLS, Bunny thumbnails, bounded segment cache and two recovery attempts are checked. Next-three preloads stop after one short segment (about four seconds); slow connections suppress them, and passed videos detach and stop requesting data.
- [x] New uploads compress to at most 720p and continue across screens. A real 20-second sample compressed from 22.4 MB to 3.84 MB; progress and double-submit prevention passed with intercepted upload responses. Ready-only publishing, ownership and retry reuse tests pass.
- [x] Removed one rechecked stale empty Bunny upload with no post reference; remaining empty uploading entries: zero. The earlier nine empty IDs were already absent. No existing posts, likes, comments or older stored files were deleted or migrated.
- [x] All four named Bunny streams played at 240p on 1 Mbps / 150 ms latency; next-three buffers and cache checked separately. All 178 regression tests and code checks pass. Physical Android and Safari were not tested; the new upload flow was not used to publish a real post.

# Following, Search, video deletion and profile navigation
- [x] Following/For You tabs with independent retained position and shared social player.
- [x] Live Users/Videos search and thumbnail-to-player navigation; live creator/caption/hashtag matches verified without changing data.
- [x] Owner-only hosted deletion of Bunny media and database video with dependent likes/comments; confirmation, failure and retry covered by tests. Anonymous hosted requests return 401.
- [x] Profile links from feeds, comments, chat lists/threads, search, notifications and connection lists; Message/Edit Profile and playable grids checked.
- [x] All 194 automated tests pass; latest code checks pass. Desktop/mobile Android-surface browser flows pass using intercepted samples. Real signed-in Following returns only followed creators' videos newest first.
- [ ] Physical Android behavior and deletion of a real published Bunny post were not exercised: require a newly packaged phone app and a disposable owner-approved post. No real users' videos were deleted during testing.

# Voice messages
- [x] Add voice fields and recipient-only listen acknowledgement without changing old message fields.
- [x] Add native AAC recording, hold/tap/cancel, retained retries and Bunny upload/delete.
- [x] Add seekable voice bubbles; both participants played real Bunny audio in isolated browser chats. Hold/tap/slide/cancel, retained upload retries, simulated live delivery and listen acknowledgements passed. All voice and existing regression tests passed. No real chat messages were sent.
- [ ] Physical Android recording requires a fresh packaged app; unavailable here.

# Separate post limits and media viewers
- [x] Atomic Pakistan-day successful-post ledger, independent defaults 1/1/1, zero closure and no allowance restoration after deletion. Exact migration rules passed isolated PostgreSQL tests; live schema and access rules verified.
- [x] Remaining counts refresh before posting; three Main Admin controls pass save tests, with no private limits downloaded by ordinary users.
- [x] Bunny chat photo/video upload, progress, cancel, retained Retry and safe per-side cleanup. API and PostgreSQL tests passed; two isolated browser conversations passed gallery sends, simulated live delivery and cancellation.
- [x] Shared photo/text/video viewer: double-tap zoom, adjacent media, sound, pause, seek, load-error Retry and retained origins. Both participant viewers and feed/profile/search entry points passed browser checks; old text/photo/voice messages remain intact.
- [x] All 264 regression tests passed; final code checks and save completed. No real user messages or posts were created or deleted.
- [ ] Physical Android gestures and live attachment uploads with real user sessions were not exercised: disposable-account creation was declined. Requires an owner-approved phone/session check after publishing and packaging.

# Real thumbnails and search browsing
- [x] Shared real thumbnails in grids, chat, loading and failed playback; new video frames saved to Bunny.
- [x] Trending/Saved search with live filtering and tap/swipe tabs; Saved-only 15-item More; all profile posts scroll automatically.
- [x] All 285 tests and final code checks passed. Isolated browser checks passed for real interior-frame extraction, Trending/Saved, search, 15/30/32 expansion, swipe tabs and full-screen return. No real posts/messages modified.
- [ ] Real-account Bunny thumbnail saving and physical Android checks require an owner-approved session and a new phone build; not exercised here.

# Emoji and personal stickers
- [x] Add secure deduplicated registry, private 100-sticker collections and additive chat/comment fields.
- [x] Add shared emoji panel, sticker maker, immediate sends, received-sticker menus and comment likes/replies.
- [x] Exercise database rules, upload deduplication, panel behaviour and existing regression tests; all 317 regression tests and final build OK. Desktop/mobile intercepted-account browser checks passed for real emoji data, immediate chat/comment sends, sticker maker, likes/replies and unobstructed send controls. No real users or Bunny files modified.
- [ ] Physical Android camera, keyboard and real-account Bunny uploads require an owner-approved phone/session check.
