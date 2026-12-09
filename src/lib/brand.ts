// Single source of truth for the app's brand identity.
// Every page title, meta tag and logo label reads from here so branding cannot drift.
export const APP_NAME = "Sidoo";

export const APP_TITLE = `${APP_NAME} — Short Video & Real Earning App`;

export const APP_TAGLINE = "Short Videos • Real AdMob Revenue Sharing";

export const APP_DESCRIPTION =
  "Watch short videos, create content, and earn real AdMob-shared coins with 10-minute fast withdrawal.";

export const APP_THEME_COLOR = "#0a0a0a";

/** Builds a consistent "<Page> — Sidoo" document title. */
export function appTitle(page: string): string {
  return `${page} — ${APP_NAME}`;
}
