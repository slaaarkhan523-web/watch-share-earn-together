// Pure rules for comments and the Followers / Following / Likes lists.
export type ProfileList = "followers" | "following" | "likes";

/** Which list a profile may open. Likes are private to the profile's own account. */
export function profileList(value: unknown, own: boolean): ProfileList | null {
  if (value === "followers" || value === "following") return value;
  return value === "likes" && own ? "likes" : null;
}

export const LIST_TITLE: Record<ProfileList, string> = { followers: "Followers", following: "Following", likes: "Likes" };

export function emptyListText(kind: ProfileList): string {
  if (kind === "followers") return "No followers yet";
  return kind === "following" ? "Not following anyone yet" : "No likes yet";
}

/** A comment can be removed by the person who wrote it or by the owner of the video. Nobody else. */
export function canDeleteComment(comment: { user_id: string }, viewerId: string | null | undefined, videoOwnerId: string): boolean {
  if (!viewerId) return false;
  return comment.user_id === viewerId || videoOwnerId === viewerId;
}

/** Short age of a comment or like: "Just now", "5m", "3h", "2d", then the date. */
export function timeAgo(iso: string, now = new Date()): string {
  const then = new Date(iso);
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);
  if (!Number.isFinite(seconds)) return "";
  if (seconds < 60) return "Just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 7 * 86_400) return `${Math.floor(seconds / 86_400)}d`;
  return then.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}

export const MAX_COMMENT_LENGTH = 500;
