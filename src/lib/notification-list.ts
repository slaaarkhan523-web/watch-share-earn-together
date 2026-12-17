export function prependNotification<T extends { id: string }>(items: T[], item: T): T[] {
  return [item, ...items.filter(existing => existing.id !== item.id)].slice(0, 50);
}

/** The only alert kinds the Android app lists, counts, marks as read or receives as a phone push. */
export const APP_NOTIFICATION_TYPES = ["like", "comment", "follow", "message", "broadcast"];

export function isAppNotification(type: string): boolean {
  return APP_NOTIFICATION_TYPES.includes(type);
}

/** Live listener filter: the database fills app_user_id only on the alert kinds above, so other kinds are never delivered. */
export function appAlertFilter(userId: string): string {
  return `app_user_id=eq.${userId}`;
}
