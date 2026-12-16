export const SURFACE = "app" as const;
export const SITE = {
  title: "Sidoo — Short Video App",
  description: "Post short videos, like, comment, follow creators and chat with friends on Sidoo.",
} as const;
/** Where the back arrow on the Privacy and Terms screens goes. */
export const LEGAL_BACK = "/settings" as const;
/** First path segments this product serves; anything else is a 404. */
export const ROUTE_SEGMENTS: readonly string[] = [
  "",
  "chats",
  "coins",
  "help",
  "notifications",
  "privacy",
  "profile",
  "search",
  "settings",
  "terms",
  "upload",
];
