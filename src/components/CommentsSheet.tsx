import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { addComment, COMMENT_LIMIT, fetchComments, removeComment, type VideoComment } from "@/lib/social-client";
import { canDeleteComment, MAX_COMMENT_LENGTH, timeAgo } from "@/lib/social-rules";
import { ProfileLink } from "@/components/ProfileLink";
import { UserAvatar } from "@/components/UserAvatar";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Every comment on one video, visible to everyone, with live new comments. */
export function CommentsSheet({ videoId, videoOwnerId, onClose, onCount }: { videoId: string; videoOwnerId: string; onClose: () => void; onCount: (count: number) => void }) {
  const { user, profile, setAuthModalOpen } = useApp();
  const client = useQueryClient();
  const key = ["video-comments", videoId];
  const list = useQuery({ queryKey: key, queryFn: () => fetchComments(videoId), staleTime: 0, refetchOnMount: "always" });
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState<VideoComment | null>(null);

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
      const saved = await addComment(videoId, user.id, content);
      const mine: VideoComment = { ...saved, person: profile ? { id: user.id, username: profile.username, display_name: profile.display_name, avatar_url: profile.avatar_url } : null };
      client.setQueryData<VideoComment[]>(key, (previous) => [mine, ...(previous ?? []).filter((c) => c.id !== mine.id)]);
      setText("");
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
      client.setQueryData<VideoComment[]>(key, (previous) => (previous ?? []).filter((c) => c.id !== target.id));
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Could not delete comment");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/70 backdrop-blur-sm">
      <div role="dialog" aria-label="Comments" className="w-full max-w-lg rounded-t-2xl border-t border-border bg-card p-4">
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
                        <p className="mt-0.5 whitespace-pre-wrap break-words text-muted-foreground">{c.content}</p>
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
        <form onSubmit={(event) => void submit(event)} className="mt-3 flex gap-2">
          <Input aria-label="Add a comment" placeholder="Add a comment..." maxLength={MAX_COMMENT_LENGTH} value={text} onChange={(e) => setText(e.target.value)} />
          <Button type="submit" disabled={sending} className="bg-sidoo-gradient text-primary-foreground">Post</Button>
        </form>
      </div>
      <ConfirmDelete open={Boolean(deleting)} title="Delete this comment?" body="The comment will be removed for everyone." onCancel={() => setDeleting(null)} onConfirm={() => void confirmDelete()} />
    </div>
  );
}
