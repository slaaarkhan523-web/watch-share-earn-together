# Sidoo

Build a complete International Level Short Video App "Sidoo" like TikTok. For TESTING ONLY, NOT for Play Store yet. Make Debug APK for direct WhatsApp sharing. Show "TEST VERSION - 10 MIN FAST WITHDRAW" on Splash Screen.

APP EARNING MODEL - 100% REAL, NO FAKE:
App earns real money from Google AdMob Ads. App shares that real AdMob revenue with Creators and Viewers. No fake earning.

1. ADMOB INTEGRATION:
Integrate Google AdMob properly:
- Banner Ads on Home Feed bottom, Profile, Search Page
- Interstitial Ads after every 3 videos scroll
- Rewarded Ads - User watches full Ad to earn extra coins
- Native Ads inside Video Feed after every 5 videos
- Use Test AdMob IDs for now, Admin can change to Real AdMob IDs later from Admin Panel
- Admin Dashboard shows: Total AdMob Revenue, Daily Revenue, Total Impressions, Clicks, eCPM

2. VIEWER EARNING SYSTEM - FOR ALL USERS, NO UNLOCK NEEDED:
Every user can earn from Day 1:
- Watch 1 Full Video = 5 Coins
- Watch 10 Videos Daily Bonus = 20 Extra Coins
- Daily Check-in: Day 1 = 50 Coins, Day 2 = 60 Coins, Day 3 = 80 Coins, Day 7 = 200 Coins
- Like Video = 2 Coins (Max 20 likes per day)
- Comment = 3 Coins (Max 10 comments per day)
- Share Video = 10 Coins
- Watch Rewarded Ad Completely = 30 Coins
- Refer Friend who installs and watches 5 videos = 150 Coins
- Daily Limit: Viewer can earn max 500 Coins per day from watching

3. CREATOR EARNING UNLOCK SYSTEM:
Show "Creator Earning Center" in Profile with progress bars:
Unlock Conditions to become Creator:
- 100 Followers
- 1000 Total Views
- 500 Total Likes
- 5 Original Videos Uploaded
- No Community Violation in last 30 days
Show Progress Bar for each with % complete.
When all complete, show button "Apply for Creator Earning"
After Apply, status = "Under Review - 24 to 48 Hours"
Admin approves in Admin Panel.
After Approval, show "Creator Earning Unlocked" + Verified Blue Badge on Profile

4. CREATOR EARNING - HOW MUCH CREATOR WILL EARN:
Creator earns from AdMob revenue on his videos:
- 1000 Views = 100 Coins = 10 PKR
- 10,000 Views = 1000 Coins = 100 PKR
- 100,000 Views = 10,000 Coins = 1000 PKR
- 1 Million Views = 100,000 Coins = 10,000 PKR
Revenue Share: Creator gets 60% of Ad Revenue from his videos, App keeps 40% for server + cost.
Creator Dashboard shows: Total Views, Total Earnings Today, This Week, This Month, Estimated Balance.
Creator Extra Earning:
- Per New Follower = 5 Coins
- Per 100 Likes = 50 Coins
- Per Video Upload = 20 Coins

5. COINS TO MONEY - FIXED RATE:
Conversion Rate (Fixed, Transparent for all):
- 1000 Coins = 100 PKR
- 5000 Coins = 500 PKR
- 10000 Coins = 1000 PKR

6. WITHDRAW SYSTEM - NO LIMIT, ONLY ADMIN APPROVAL:
- NO MINIMUM WITHDRAW LIMIT - User can withdraw any amount, even 10 Coins = 1 PKR
- NO MAXIMUM WITHDRAW LIMIT - User can withdraw all his balance
- Withdraw is approved ONLY by Admin. No auto-approve.
- When user requests withdraw, status shows: Requested > Waiting for Admin Approval > Approved > Sending > Money Sent
- Show Countdown Timer after Admin Approval: "Your money will arrive in 10:00 minutes"
- Send Push Notification when money sent: "Your money has been sent to your Easypaisa / JazzCash"
- If Admin Rejects, coins auto-refund to user wallet + show reason
- Withdraw Timing: 24 Hours Available, 7 Days a Week
- Withdraw Methods: Easypaisa, JazzCash, Bank Transfer
- Show in Wallet Page: "FAST WITHDRAW - 10 MINUTES" Green Badge
- Admin Panel: Approve / Reject Withdraw Requests, See all withdraw requests with user name, coins, PKR, account number, account title

7. MAIN APP FEATURES:
- Splash Screen "Sidoo" with Logo, Show "TEST VERSION - 10 MIN FAST WITHDRAW"
- Login with Email, Google, Phone OTP
- Home Feed Vertical Scroll like TikTok, Video Auto-Play
- Like, Comment, Share, Follow, Save, Report Button on each video
- Upload Video - Add Title, Hashtags, Description, Select Category, Add Music
- Search - Users, Videos, Hashtags, Trending Videos
- Profile - Photo, Bio, Followers, Following, Total Earnings, Coins Balance, My Videos
- Notifications - Like, Comment, Follow, Earning Unlocked, Withdraw Sent
- Wallet Page - Coins Balance, Earning History, Withdraw Button, Withdraw History
- Leaderboard - Top Creators of Week, Top Earners
- Settings - Edit Profile, Change Language English/Urdu, Logout, Delete Account, Privacy Policy, Terms

8. ADMIN PANEL:
- Total Users, Total Videos, Total Coins Given, Total AdMob Revenue
- Approve / Reject Creator Earning Applications
- Approve / Reject Withdraw Requests - This is the ONLY way to approve withdraw
- Manage AdMob IDs - Change Banner, Interstitial, Rewarded IDs
- Change Coins Rate - Admin can change 1000 Coins = ? PKR
- Delete Bad Videos / Ban User
- Send Push Notification to All Users
- Auto-Withdraw Control - Keep OFF, Admin will approve manually

9. VIDEO STORAGE:
Use Supabase Storage bucket "videos" for persistent storage. Save video URL in database table "videos". Show all users videos from database in feed. No local-only storage.

DESIGN:
International App Design like TikTok - Black Background, White Text, Red + Pink Gradient Buttons, Smooth Scroll, Fast Loading, English + Urdu Language Option.

This project was built with [Lovable](https://lovable.dev).

**Share / Invite link**: https://play.google.com/store/apps/details?id=com.sidoo.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/fc010edb-d8c4-5655-84d6-f0539c92fe8d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
