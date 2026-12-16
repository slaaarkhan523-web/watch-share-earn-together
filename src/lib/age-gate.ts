// Sidoo is for people aged 13 and over. The date of birth is checked on the device and never stored.
export const MINIMUM_AGE = 13;
const BLOCKED_KEY = "sidoo.age.blocked";
const CHECKED_KEY = "sidoo.age.checked";

/** Full years between a YYYY-MM-DD date of birth and now; null when the date is not a real past date. */
export function ageInYears(birthDate: string, now = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate.trim());
  if (!match) return null;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const born = new Date(Date.UTC(year, month - 1, day));
  if (born.getUTCFullYear() !== year || born.getUTCMonth() !== month - 1 || born.getUTCDate() !== day) return null;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  if (born.getTime() > today || year < 1900) return null;
  const hadBirthday = now.getMonth() + 1 > month || (now.getMonth() + 1 === month && now.getDate() >= day);
  return now.getFullYear() - year - (hadBirthday ? 0 : 1);
}

export function isOldEnough(birthDate: string, now = new Date()): boolean {
  const age = ageInYears(birthDate, now);
  return age !== null && age >= MINIMUM_AGE;
}

/** Remembers on this device that an under-age date was entered, so the answer cannot simply be retried. */
export function isAgeBlocked(): boolean { return window.localStorage.getItem(BLOCKED_KEY) === "1"; }
export function blockForAge(): void { window.localStorage.setItem(BLOCKED_KEY, "1"); }

/** A date of birth that passed on the sign-up form is not asked for again after the account opens. */
export function markAgeChecked(): void { window.sessionStorage.setItem(CHECKED_KEY, "1"); }
export function consumeAgeChecked(): boolean {
  const checked = window.sessionStorage.getItem(CHECKED_KEY) === "1";
  window.sessionStorage.removeItem(CHECKED_KEY);
  return checked;
}
