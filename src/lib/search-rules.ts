/** Escape wildcards and PostgREST syntax while keeping Unicode names searchable. */
export function safePeopleSearch(query: string) { return query.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 100); }
