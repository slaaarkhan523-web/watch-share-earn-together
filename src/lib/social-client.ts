import { supabase } from "@/integrations/supabase/client";

export type Person = { id: string; username: string; display_name: string; avatar_url: string | null };
export const LIST_PAGE = 50;
export const COMMENT_LIMIT = 1000;

const chunks = <T,>(items: readonly T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};

/** Public name and photo of each person; people who are not visible to this account are left out. */
export async function loadPeople(ids: readonly string[]): Promise<Map<string, Person>> {
  const people = new Map<string, Person>();
  for (const part of chunks([...new Set(ids)], 100)) {
    const { data, error } = await supabase.from("profiles_public").select("id,username,display_name,avatar_url").in("id", part);
    if (error) throw new Error(error.message);
    for (const p of data ?? []) {
      if (p.id) people.set(p.id, { id: p.id, username: p.username ?? "", display_name: p.display_name ?? "", avatar_url: p.avatar_url ?? null });
    }
  }
  return people;
}

async function followedAmong(me: string | null, ids: readonly string[]): Promise<Set<string>> {
  if (!me || ids.length === 0) return new Set();
  const { data, error } = await supabase.from("follows").select("following_id").eq("follower_id", me).in("following_id", [...new Set(ids)]);
  if (error) throw new Error(error.message);
  return new Set((data ?? []).map((row) => row.following_id));
}

export type ConnectionRow = { key: string; userId: string; person: Person | null; followed: boolean };

/** One page of the people who follow an account, or of the people it follows, newest first. */
export async function fetchConnections(ownerId: string, kind: "followers" | "following", offset: number, me: string | null): Promise<ConnectionRow[]> {
  const { data, error } = await supabase.from("follows").select("id, follower_id, following_id")
    .eq(kind === "followers" ? "following_id" : "follower_id", ownerId)
    .order("created_at", { ascending: false }).order("id")
    .range(offset, offset + LIST_PAGE - 1);
  if (error) throw new Error(error.message);
  const rows = (data ?? []).map((row) => ({ key: row.id, userId: kind === "followers" ? row.follower_id : row.following_id }));
  const ids = rows.map((row) => row.userId);
  const [people, followed] = await Promise.all([loadPeople(ids), followedAmong(me, ids)]);
  return rows.map((row) => ({ ...row, person: people.get(row.userId) ?? null, followed: followed.has(row.userId) }));
}

export type LikeRow = { key: string; userId: string; person: Person | null; videoTitle: string; videoId:string; created_at: string };

/** One page of likes on an account's own videos: one row per like, newest first. */
export async function fetchLikes(ownerId: string, offset: number): Promise<LikeRow[]> {
  const { data, error } = await supabase.from("video_likes")
    .select("id, video_id, user_id, created_at, videos!inner(title, user_id, is_removed)")
    .eq("videos.user_id", ownerId).eq("videos.is_removed", false)
    .order("created_at", { ascending: false }).order("id")
    .range(offset, offset + LIST_PAGE - 1);
  if (error) throw new Error(error.message);
  const people = await loadPeople((data ?? []).map((row) => row.user_id));
  return (data ?? []).map((row) => ({ key: row.id, userId: row.user_id, person: people.get(row.user_id) ?? null, videoId:row.video_id, videoTitle: row.videos.title || "Untitled video", created_at: row.created_at }));
}

let followingVersion = 0;
export function getFollowingVersion() { return followingVersion; }
export async function setFollow(me: string, target: string, follow: boolean): Promise<void> {
  const { error } = follow
    ? await supabase.from("follows").upsert({ follower_id: me, following_id: target }, { onConflict: "follower_id,following_id", ignoreDuplicates: true })
    : await supabase.from("follows").delete().eq("follower_id", me).eq("following_id", target);
  if (error) throw new Error(error.message);
  followingVersion += 1;
}

export type VideoComment = { id: string; user_id: string; content: string; created_at: string; person: Person | null; comment_type?: string; sticker_id?: string | null; sticker_url?: string | null; parent_id?: string | null; likes?: number; liked?: boolean };

/** Every comment on a video, newest first, with each commenter's name and photo. */
export async function fetchComments(videoId: string): Promise<VideoComment[]> {
  const { data, error } = await supabase.from("video_comments").select("id, user_id, content, created_at, comment_type, sticker_id, sticker_url, parent_id")
    .eq("video_id", videoId).order("created_at", { ascending: false }).order("id").limit(COMMENT_LIMIT);
  if (error) throw new Error(error.message);
  const people = await loadPeople((data ?? []).map((row) => row.user_id));
  const { data: session } = await supabase.auth.getSession();
  const totals = session.session && data?.length ? await supabase.rpc('comment_like_totals', { p_ids: data.map(c => c.id) }) : { data: [], error: null };
  if (totals.error) throw new Error(totals.error.message);
  const byId = new Map((totals.data ?? []).map(t => [t.comment_id, t]));
  return (data ?? []).map((row) => ({ ...row, person: people.get(row.user_id) ?? null, likes: byId.get(row.id)?.total ?? 0, liked: byId.get(row.id)?.liked ?? false }));
}

export async function addStickerComment(videoId: string, userId: string, sticker: { id: string; image_url: string }, parentId: string | null = null) {
  const { data, error } = await supabase.from('video_comments').insert({ video_id: videoId, user_id: userId, content: 'Sticker', comment_type: 'sticker', sticker_id: sticker.id, sticker_url: sticker.image_url, parent_id: parentId }).select('id,user_id,content,created_at,comment_type,sticker_id,sticker_url,parent_id').single();
  if (error) throw new Error(error.message); return data;
}
export async function replyComment(videoId: string, userId: string, content: string, parentId: string) {
  const { data, error } = await supabase.from('video_comments').insert({ video_id: videoId, user_id: userId, content, parent_id: parentId }).select('id,user_id,content,created_at,parent_id').single();
  if (error) throw new Error(error.message); return data;
}
export async function likeComment(userId: string, commentId: string, liked: boolean) {
  const { error } = liked ? await supabase.from('comment_likes').upsert({ user_id: userId, comment_id: commentId }, { onConflict: 'user_id,comment_id', ignoreDuplicates: true }) : await supabase.from('comment_likes').delete().eq('user_id', userId).eq('comment_id', commentId);
  if (error) throw new Error(error.message);
}

export async function addComment(videoId: string, userId: string, content: string): Promise<{ id: string; user_id: string; content: string; created_at: string }> {
  const { data, error } = await supabase.from("video_comments").insert({ video_id: videoId, user_id: userId, content })
    .select("id, user_id, content, created_at").single();
  if (error) throw new Error(error.message);
  return data;
}

/** The database decides who may delete; when it refuses, nothing is removed and this fails. */
export async function removeComment(id: string): Promise<void> {
  const { data, error } = await supabase.from("video_comments").delete().eq("id", id).select("id");
  if (error) throw new Error(error.message);
  if (!data || data.length === 0) throw new Error("You cannot delete this comment.");
}
