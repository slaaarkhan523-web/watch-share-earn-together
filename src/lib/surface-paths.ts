/** True when the first segment of a path belongs to the product being served. */
export function pathAllowed(segments: readonly string[], pathname: string): boolean {
  return segments.includes(pathname.split("/")[1] ?? "");
}
