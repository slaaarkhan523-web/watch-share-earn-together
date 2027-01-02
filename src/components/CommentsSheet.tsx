import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { addComment, addStickerComment, replyComment, likeComment, COMMENT_LIMIT, fetchComments, removeComment, type VideoComment } from "@/lib/social-client";
import { canDeleteComment, MAX_COMMENT_LENGTH, timeAgo } from "@/lib/social-rules";
import { ProfileLink } from "@/components/ProfileLink";
import { UserAvatar } from "@/components/UserAvatar";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { EmojiComposer } from "@/components/stickers/EmojiComposer";
import { StickerImage } from "@/components/stickers/StickerImage";
import type { Sticker } from "@/lib/sticker-rules";

/** Every comment on one video, visible to everyone, with live new comments. */
export function CommentsSheet({ videoId, videoOwnerId, onClose, onCount }: { videoId: string; videoOwnerId: string; onClose: () => void; onCount: (count: number) => void }) {
  const { user, profile, setAuthModalOpen } = useApp();
  const client = useQueryClient();
  const key = ["video-comments", videoId];
  const list = useQuery({ queryKey: key, queryFn: () => fetchComments(videoId), staleTime: 0, refetchOnMount: "always" });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState<VideoComment | null>(null);
  const [replying, setReplying] = useState<VideoComment | null>(null);
  const [liking, setLiking] = useState<string | null>(null);

  // Someone else's new comment refreshes the open list.
  useEffect(() => {
    const channel = supabase.channel(`video-comments-${videoId}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "video_comments", filter: `video_id=eq.${videoId}` }, () => {
        void client.invalidateQueries({ queryKey: ["video-comments", videoId] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [client, videoId]);

  // The number on the video always equals the number of comments in this list.
  const count = list.data?.length;
  useEffect(() => { if (count !== undefined && count < COMMENT_LIMIT) onCount(count); }, [count]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!user) { setAuthModalOpen(true); return; }
    const content = text.trim();
    if (!content || sending) return;
    setSending(true);
    try {
      const saved = replying ? await replyComment(videoId, user.id, content, replying.id) : await addComment(videoId, user.id, content);
      const mine: VideoComment = { ...saved, person: profile ? { id: user.id, username: profile.username, display_name: profile.display_name, avatar_url: profile.avatar_url } : null };
      client.setQueryData<VideoComment[]>(key, (previous) => [mine, ...(previous ?? []).filter((c) => c.id !== mine.id)]);
      setText("");
      setReplying(null);
    } catch (cause) {
      toast.error(cause instanceof Error ? `Could not post comment: ${cause.message}` : "Could not post comment");
    } finally { setSending(false); }
  };

  const confirmDelete = async () => {
    const target = deleting;
    setDeleting(null);
    if (!target) return;
    try {
      await removeComment(target.id);
      client.setQueryData<VideoComment[]>(key, (previous) => {
        const removed = new Set([target.id]);
        let changed = true;
        while (changed) {
          changed = false;
          for (const c of previous ?? []) if (c.parent_id && removed.has(c.parent_id) && !removed.has(c.id)) { removed.add(c.id); changed = true; }
        }
        return (previous ?? []).filter(c => !removed.has(c.id));
      });
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not delete comment");
    }
  };

  const postSticker = async (sticker: Sticker) => {
    if (!user) { setAuthModalOpen(true); return; }
    if (sending) return;
    setSending(true);
    try {
      const saved = await addStickerComment(videoId, user.id, sticker, replying?.id ?? null);
      const mine: VideoComment = { ...saved, person: profile ? { id: user.id, username: profile.username, display_name: profile.display_name, avatar_url: profile.avatar_url } : null };
      client.setQueryData<VideoComment[]>(key, (previous) => [mine, ...(previous ?? []).filter(c => c.id !== mine.id)]);
      setReplying(null);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Sticker could not be posted."); }
    finally { setSending(false); }
  };
  const toggleLike = async (comment: VideoComment) => {
    if (!user) { setAuthModalOpen(true); return; }
    if (liking) return;
    setLiking(comment.id);
    try {
      await likeComment(user.id, comment.id, !comment.liked);
      client.setQueryData<VideoComment[]>(key, previous => (previous ?? []).map(c => c.id === comment.id ? { ...c, liked: !c.liked, likes: Math.max(0, (c.likes ?? 0) + (c.liked ? -1 : 1)) } : c));
    } catch (e) { toast.error(e instanceof Error ? e.message : "Comment could not be liked."); }
    finally { setLiking(null); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/70 backdrop-blur-sm">
      <div role="dialog" aria-label="Comments" className="max-h-[95svh] w-full max-w-lg overflow-y-auto rounded-t-2xl border-t border-border bg-card p-4">
        <div className="flex items-center justify-between pb-3">
          <h3 className="text-sm font-bold text-foreground">Comments{count !== undefined ? ` (${count})` : ""}</h3>
          <button type="button" aria-label="Close comments" onClick={onClose}><X className="h-5 w-5 text-muted-foreground" /></button>
        </div>
        <div className="max-h-[50svh] overflow-y-auto py-2">
          {list.isPending ? <p className="py-6 text-center text-xs text-muted-foreground">Loading comments…</p>
            : list.isError ? <div className="py-6 text-center"><p role="alert" className="text-xs text-destructive">Comments could not be loaded.</p><Button variant="outline" size="sm" className="mt-2" onClick={() => void list.refetch()}>Try again</Button></div>
            : list.data.length === 0 ? <p className="py-6 text-center text-xs text-muted-foreground">No comments yet. Be the first to comment.</p>
            : (
              <ul className="space-y-3">
                {list.data.map((c) => {
                  const name = c.person?.display_name || c.person?.username || "Sidoo user";
                  return (
                    <li key={c.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2.5">
                      <ProfileLink userId={c.user_id} name={name}><UserAvatar size="sm" name={name} url={c.person?.avatar_url ?? null} /></ProfileLink>
                      <div className="min-w-0 rounded-lg bg-secondary/70 p-2.5 text-xs">
                        <p className="flex items-baseline gap-2">
                          <ProfileLink userId={c.user_id} name={name} className="truncate font-bold text-foreground">{name}</ProfileLink>
                          <time dateTime={c.created_at} className="shrink-0 text-[10px] text-muted-foreground">{timeAgo(c.created_at)}</time>
                        </p>
                        {c.parent_id && <p className="mt-1 border-l-2 border-border pl-2 text-[10px] text-muted-foreground">Reply to {list.data.find(parent => parent.id === c.parent_id)?.person?.display_name || "comment"}</p>}
                        {c.comment_type === "sticker" && c.sticker_id && c.sticker_url ? <StickerImage sticker={{ id: c.sticker_id, image_url: c.sticker_url }} onSend={s => void postSticker(s)} /> : <p className="mt-0.5 whitespace-pre-wrap break-words text-muted-foreground">{c.content}</p>}
                        <div className="mt-2 flex gap-3 text-muted-foreground"><button type="button" aria-label={`${c.liked ? "Unlike" : "Like"} comment by ${name}`} aria-pressed={Boolean(c.liked)} disabled={liking === c.id} className="flex items-center gap-1" onClick={() => void toggleLike(c)}><Heart className={`h-3.5 w-3.5 ${c.liked ? "fill-primary text-primary" : ""}`} />{c.likes ?? 0}</button><button type="button" onClick={() => setReplying(c)}>Reply</button></div>
                      </div>
                      {canDeleteComment(c, user?.id, videoOwnerId)
                        ? <button type="button" aria-label={`Delete comment by ${name}`} onClick={() => setDeleting(c)} className="rounded-lg p-1.5 text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                        : <span />}
                    </li>
                  );
                })}
              </ul>
            )}
        </div>
        {replying && <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground"><span>Replying to {replying.person?.display_name || "comment"}</span><button type="button" aria-label="Cancel reply" onClick={() => setReplying(null)}><X className="h-4 w-4" /></button></div>}
        <form onSubmit={(event) => void submit(event)} className="mt-3">
          <EmojiComposer value={text} onChange={setText} onSticker={s => void postSticker(s)} label="Add a comment" placeholder="Add a comment..." maxLength={MAX_COMMENT_LENGTH} disabled={sending} trailing={<Button type="submit" disabled={sending} className="bg-sidoo-gradient text-primary-foreground">Post</Button>} />
        </form>
      </div>
      <ConfirmDelete open={Boolean(deleting)} title="Delete this comment?" body="The comment will be removed for everyone." onCancel={() => setDeleting(null)} onConfirm={() => void confirmDelete()} />
    </div>
  );
}
