import { useEffect,useRef,useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useApp } from "@/lib/app-context";
import { fetchConnections, fetchLikes, LIST_PAGE, setFollow, type Person } from "@/lib/social-client";
import { emptyListText, LIST_TITLE, timeAgo, type ProfileList } from "@/lib/social-rules";
import { PostPreview } from "@/components/PostPreview";
import { UserAvatar } from "@/components/UserAvatar";
import { Button } from "@/components/ui/button";

const nextOffset = (last: readonly unknown[], pages: readonly unknown[]) => (last.length === LIST_PAGE ? pages.length * LIST_PAGE : undefined);
const unique = <T extends { key: string }>(rows: readonly T[]): T[] => [...new Map(rows.map((row) => [row.key, row])).values()];

/** Photo, name and username; tapping it opens that person's profile. */
function PersonLink({ userId, person, note }: { userId: string; person: Person | null; note?: string }) {
  const { user } = useApp();
  const name = person?.display_name || person?.username || "Sidoo user";
  const body = (
    <>
      <UserAvatar name={name} url={person?.avatar_url ?? null} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold text-foreground">{name}</span>
        {person?.username && <span className="block truncate text-xs text-muted-foreground">@{person.username}</span>}
        {note && <span className="block truncate text-[11px] text-muted-foreground">{note}</span>}
      </span>
    </>
  );
  const cls = "grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 text-left";
  if (!person) return <div className={cls}>{body}</div>;
  if (user?.id === userId) return <Link to="/profile" className={cls} aria-label={`Open ${name}'s profile`}>{body}</Link>;
  return <Link to="/user/$userId" params={{ userId }} className={cls} aria-label={`Open ${name}'s profile`}>{body}</Link>;
}

function ListFrame({ state, empty, more, children }: { state: { isPending: boolean; isError: boolean; hasNextPage: boolean; isFetchingNextPage: boolean; retry: () => void; next: () => void }; empty: string | null; more: boolean; children: ReactNode }) {
  const sentinel=useRef<HTMLDivElement>(null);
  useEffect(()=>{const element=sentinel.current;if(!more||!element)return;const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&!state.isFetchingNextPage)state.next();},{rootMargin:'300px'});observer.observe(element);return()=>observer.disconnect();},[more,state.isFetchingNextPage,state.next]);
  if (state.isPending) return <p className="mt-6 text-center text-sm text-muted-foreground">Loading…</p>;
  if (state.isError) return <div className="mt-6 text-center"><p role="alert" className="text-sm text-destructive">This list could not be loaded.</p><Button variant="outline" size="sm" className="mt-3" onClick={state.retry}>Try again</Button></div>;
  if (empty) return <p className="mt-6 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">{empty}</p>;
  return (
    <>
      <ul className="mt-4 space-y-2">{children}</ul>
      <div ref={sentinel}/>{state.isFetchingNextPage&&<p role="status">Loading…</p>}
    </>
  );
}

function PeopleList({ ownerId, kind }: { ownerId: string; kind: "followers" | "following" }) {
  const { user, setAuthModalOpen, refreshProfile } = useApp();
  const client = useQueryClient();
  const me = user?.id ?? null;
  const query = useInfiniteQuery({
    queryKey: ["profile-list", kind, ownerId, me],
    queryFn: ({ pageParam }) => fetchConnections(ownerId, kind, pageParam, me),
    initialPageParam: 0, getNextPageParam: nextOffset, staleTime: 0, refetchOnMount: "always",
  });
  // Follow buttons answer at once; the saved state arrives with the next load.
  const [changed, setChanged] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const rows = unique(query.data?.pages.flat() ?? []);

  const toggle = async (userId: string, follow: boolean) => {
    if (!me) { setAuthModalOpen(true); return; }
    setBusy(userId);
    try {
      await setFollow(me, userId, follow);
      setChanged((previous) => ({ ...previous, [userId]: follow }));
      await Promise.all([refreshProfile(), client.invalidateQueries({ queryKey: ["user-profile"] })]);
    } catch {
      toast.error("Could not update follow");
    } finally { setBusy(null); }
  };

  return (
    <ListFrame
      state={{ isPending: query.isPending, isError: query.isError, hasNextPage: query.hasNextPage, isFetchingNextPage: query.isFetchingNextPage, retry: () => void query.refetch(), next: () => void query.fetchNextPage() }}
      empty={rows.length === 0 ? emptyListText(kind) : null} more={query.hasNextPage}
    >
      {rows.map((row) => {
        const followed = changed[row.userId] ?? row.followed;
        const name = row.person?.display_name || row.person?.username || "Sidoo user";
        return (
          <li key={row.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-border bg-card p-3">
            <PersonLink userId={row.userId} person={row.person} />
            {row.person && row.userId !== me && (
              <Button type="button" size="sm" variant={followed ? "secondary" : "default"} disabled={busy === row.userId} aria-label={`${followed ? "Unfollow" : "Follow"} ${name}`} onClick={() => void toggle(row.userId, !followed)}>
                {followed ? "Following" : "Follow"}
              </Button>
            )}
          </li>
        );
      })}
    </ListFrame>
  );
}

function LikesList({ ownerId }: { ownerId: string }) {
  const query = useInfiniteQuery({
    queryKey: ["profile-list", "likes", ownerId],
    queryFn: ({ pageParam }) => fetchLikes(ownerId, pageParam),
    initialPageParam: 0, getNextPageParam: nextOffset, staleTime: 0, refetchOnMount: "always",
  });
  const rows = unique(query.data?.pages.flat() ?? []);
  return (
    <ListFrame
      state={{ isPending: query.isPending, isError: query.isError, hasNextPage: query.hasNextPage, isFetchingNextPage: query.isFetchingNextPage, retry: () => void query.refetch(), next: () => void query.fetchNextPage() }}
      empty={rows.length === 0 ? emptyListText("likes") : null} more={query.hasNextPage}
    >
      {rows.map((row) => (
        <li key={row.key} className="rounded-xl border border-border bg-card p-3">
          <PersonLink userId={row.userId} person={row.person} note={`Liked "${row.videoTitle}" · ${timeAgo(row.created_at)}`} /><PostPreview id={row.videoId}/>
        </li>
      ))}
    </ListFrame>
  );
}

/** The Followers, Following or Likes screen of one profile. */
export function ProfileListScreen({ ownerId, kind, count, back }: { ownerId: string; kind: ProfileList; count: number; back: ReactNode }) {
  return (
    <section aria-labelledby="profile-list-title">
      <div className="flex items-center gap-3">
        {back}
        <h1 id="profile-list-title" className="min-w-0 flex-1 truncate text-xl font-extrabold text-foreground">{LIST_TITLE[kind]} ({count})</h1>
      </div>
      {kind === "likes" ? <LikesList ownerId={ownerId} /> : <PeopleList ownerId={ownerId} kind={kind} />}
    </section>
  );
}
