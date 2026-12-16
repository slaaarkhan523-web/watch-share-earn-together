export const BOOST_PACKAGES = [
  { hours: 1, coins: 250 }, { hours: 3, coins: 500 }, { hours: 6, coins: 800 },
  { hours: 12, coins: 1200 }, { hours: 24, coins: 1500 },
] as const;
export function effectiveStreak(lastClaim: string | null, streak: number, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  const yesterday = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);
  return lastClaim === today || lastClaim === yesterday ? streak : 0;
}
export function boostActive(expiresAt: string | null, cancelledAt: string | null = null, now = Date.now()) {
  return Boolean(expiresAt && !cancelledAt && new Date(expiresAt).getTime() > now);
}
export function boostTimeLeft(expiresAt: string, now = Date.now()) {
  const minutes = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 60000));
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m left`;
}
export function boostPurchaseAllowed(balance: number, hours: number, kind: "profile" | "post", hasActive: boolean, isOwnPost: boolean) {
  const pack = BOOST_PACKAGES.find(p => p.hours === hours);
  if (!pack) return { allowed: false, reason: "Choose a valid boost package" };
  if (kind === "post" && !isOwnPost) return { allowed: false, reason: "You can only boost your own available videos" };
  if (hasActive) return { allowed: false, reason: "Cancel or wait for your current boost to finish first" };
  if (balance < pack.coins) return { allowed: false, reason: "Not Enough Coins - Watch Ad or Claim Streak" };
  return { allowed: true, reason: "" };
}
