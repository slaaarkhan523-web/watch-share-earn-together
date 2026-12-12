export const HELP_CONTACT_EMAIL = "sidoostudio@gmail.com";

export interface HelpFaq {
  question: string;
  answer: string;
}

export const HELP_FAQS: HelpFaq[] = [
  {
    question: "How to earn coins?",
    answer:
      "Open the Wallet and claim your Daily Check-in — the streak pays 50 coins on day 1 and grows up to 500. You can also watch a rewarded ad for 50 coins, up to 10 ads (500 coins) a day. Coins are for in-app use only, like boosts — they never turn into cash.",
  },
  {
    question: "How to withdraw earnings?",
    answer:
      "Cash comes from verified ad views on your own videos once earning is unlocked (500 followers, 2,000 likes, 10,000 views and 5 active referrals). Open the Wallet, tap Withdraw Now and choose JazzCash, Easypaisa or bank. The minimum withdrawal is $2 (Rs. 550) and the Sidoo Admin approves every request.",
  },
  {
    question: "How to change password?",
    answer:
      "Sidoo does not have an in-app password change yet. Email sidoostudio@gmail.com from the email address you signed up with and the Sidoo Admin will send you a password reset link.",
  },
  {
    question: "How to upload a video?",
    answer:
      "Tap the + button in the bottom bar, choose a video from your phone, add a title, description and hashtags, then post it. Long videos are compressed automatically so they upload faster.",
  },
  {
    question: "How to invite friends?",
    answer:
      "Open Settings → Invite Friends to share your referral code. A friend stays inactive for the first 24 hours after joining with your link or code, then activates automatically — no profile setup or video watching is needed. After 15 days without opening the app, they become inactive until they return.",
  },
];

export function helpMailto(subject = "Sidoo Help"): string {
  return `mailto:${HELP_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}
