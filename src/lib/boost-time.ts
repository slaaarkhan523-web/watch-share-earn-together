// Shared by both products: whether a promotion is still running and how long it has left.
export function boostActive(expiresAt: string | null, cancelledAt: string | null = null, now = Date.now()) {
  return Boolean(expiresAt && !cancelledAt && new Date(expiresAt).getTime() > now);
}
export function boostTimeLeft(expiresAt: string, now = Date.now()) {
  const minutes = Math.max(0, Math.ceil((new Date(expiresAt).getTime() - now) / 60000));
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m left`;
}
