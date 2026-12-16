export const HELP_CONTACT_EMAIL = "sidoostudio@gmail.com";

export interface HelpFaq {
  question: string;
  answer: string;
}

export const HELP_FAQS: HelpFaq[] = [
  {
    question: "How to get coins?",
    answer:
      "Open Coins and claim your Daily Check-in — the streak gives 50 coins on day 1 and grows up to 500. You can also watch a rewarded ad for 50 coins, up to 10 ads (500 coins) a day. Coins are only for use inside Sidoo, like boosts, and have no real-world value.",
  },
  {
    question: "How to change password?",
    answer:
      "Sidoo does not have an in-app password change yet. Email sidoostudio@gmail.com from the email address you signed up with and the Sidoo Team will send you a password reset link.",
  },
  {
    question: "How to upload a video?",
    answer:
      "Tap the + button in the bottom bar, choose a video from your phone, add a title, description and hashtags, then post it. Only upload videos and sound that you made yourself. Long videos are compressed automatically so they upload faster.",
  },
  {
    question: "How to report or block someone?",
    answer:
      "Tap the flag on any video or profile to report it to the Sidoo Team, or the block icon to stop seeing that person's videos and chats.",
  },
  {
    question: "How to invite friends?",
    answer: "Open Settings → Invite Friends to share Sidoo together with your invite code.",
  },
  {
    question: "How to delete my account?",
    answer:
      "Open Settings → Delete My Account. Your account, videos, messages and coins are removed permanently and cannot be restored.",
  },
];

export function helpMailto(subject = "Sidoo Help"): string {
  return `mailto:${HELP_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;
}
