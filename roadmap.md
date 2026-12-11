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
- [ ] Real AdMob delivery awaits a native SDK and provider-verified completion integration; no simulated rewards.

# Sidoo branding, sharing and notifications
- [ ] Exact logo, black splash and 512x512 icon: awaiting the missing image upload.
- [ ] OneSignal closed-app push and first-login permission: public App ID received (`fdf3780f-8ce8-4612-a201-a4baffbc6a58`); AppJet has no push settings page, so the delivery path (Sidoo site web push vs. the Play Store Android app) awaits the owner's choice. Do not enable website push or create a replacement Android app without that choice.
- [x] Add persistent social alerts, a home bell and live private notification list; rollback tests passed for message/like/comment/follow, self-action and block suppression.
- [x] Use the specified Play Store link and share text; preserve referral code in invites. Verified with the signed-in owner.
- [x] Check changed screens and tests: home bell, private list, mobile invite and Main Admin announcement/history; 45 unit tests passed and build OK. No real broadcast or device push was sent.
