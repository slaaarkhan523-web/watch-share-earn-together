export function prependNotification<T extends { id: string }>(items: T[], item: T): T[] {
  return [item, ...items.filter(existing => existing.id !== item.id)].slice(0, 50);
}