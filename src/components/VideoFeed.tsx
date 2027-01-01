import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { MediaBackdrop } from "@/components/MediaBackdrop";
import {
  BadgeCheck,
  Bookmark,
  Flag,
  Heart,
  MessageCircle,
  Music2,
  Share2,
  Search,
  UserPlus,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { ReportBlockButtons, useBlockedIds } from "@/components/SafetyActions";
import { AdMobBanner, AdMobInterstitialModal } from "@/components/AdMobComponents";
import { adUnitId, canShowAd, shouldShowInterstitial, withNativeAds } from "@/lib/ad-rules";
import { NativeFeedAd, useNativeFeedAds } from "@/components/NativeFeedAds";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/NotificationBell";
import { shareSidoo } from "@/lib/sidoo-share";
import { MediaViewer, type ViewerItem } from "@/components/MediaViewer";
import { PostThumbnail } from "@/components/PostThumbnail";
import { FeedPlayback } from "@/components/FeedPlayback";
import { UserAvatar } from "@/components/UserAvatar";
import { CommentsSheet } from "@/components/CommentsSheet";
import { getFeedCache } from "@/lib/feed-session";
export { resetFeedCache } from "@/lib/feed-session";
import { getFollowingVersion, setFollow } from "@/lib/social-client";
import { DeleteVideo } from "@/components/DeleteVideo";
import { ProfileLink, SocialBack } from "@/components/ProfileLink";
import type { PostType } from "@/lib/post-client";
import { allowVideoPreload, type ConnectionInfo } from "@/lib/playback-rules";

export interface FeedVideo {
  id: string;
  user_id: string;
  title: string;
  description: string;
  hashtags: string[];
  category: string;
  music_name: string;
  video_url: string;
  views_count: number;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  saves_count: number;
  creator_name: string;
  creator_username: string;
  creator_verified: boolean;
  creator_avatar: string | null;
  featured_until?: string | null;
  is_sample?: boolean;
  post_type?: PostType;
  thumbnail_url?: string | null;
}


const FEED_PAGE = 8;
// The page itself scrolls (not an inner box) and never rests at the very top, so phone
// app wrappers and browsers never see a "pull down to refresh" gesture on the feed.
const TOP_GAP = 2;
// Lives for the whole app session so the feed keeps its videos and position across pages.
type FeedProps = { following?: boolean; initialId?: string; ownerId?: string; query?: string };
export function VideoFeed(props: FeedProps) {
  const { user } = useApp();
  const key = JSON.stringify([user?.id ?? 'guest', Boolean(props.following), props.following ? getFollowingVersion() : 0, props.initialId, props.ownerId, props.query]);
  return <SocialFeed key={key} cacheKey={key} {...props} />;
}


/** Keeps one broken video from taking down the whole feed. */
class SlideBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() {
    if (this.state.failed) {
      return <div className="snap-feed-item flex h-[calc(100svh-4rem)] w-full flex-col items-center justify-center gap-3 bg-background px-6 text-center"><p className="text-sm text-muted-foreground">This video couldn't be shown.</p><Button variant="outline" size="sm" onClick={() => this.setState({ failed: false })}>Try again</Button></div>;
    }
    return this.props.children;
  }
}
function RenderSlide({ render }: { render: () => ReactNode }) { return <>{render()}</>; }

function SocialFeed({ cacheKey, following = false, initialId, ownerId, query }: FeedProps & { cacheKey: string }) {
  const feedCache = getFeedCache(cacheKey);
  const {
    user,
    profile,
    appSettings,
    isVip,
    setAuthModalOpen,
    authModalOpen,
  } = useApp();

  const loadingMoreRef = useRef(false);
  const [videos, setVideos] = useState<FeedVideo[]>(feedCache.videos);
  const [activeIndex, setActiveIndex] = useState(feedCache.index);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [followedIds, setFollowedIds] = useState<Set<string>>(new Set());
  const [interstitialOpen, setInterstitialOpen] = useState(false);
  const [viewerVideo, setViewerVideo] = useState<FeedVideo | null>(null);
  const [commentVideo, setCommentVideo] = useState<FeedVideo | null>(null);
  const scrollCountRef = useRef(0);
  const feedRef = useRef<HTMLDivElement>(null);
  const checkedIds = useRef(new Set<string>());
  const [feedError, setFeedError] = useState("");
  const [feedLoading, setFeedLoading] = useState(feedCache.videos.length === 0);
  const [failedIds, setFailedIds] = useState<Set<string>>(new Set());
  const [preloadAllowed, setPreloadAllowed] = useState(false);
  useEffect(() => {
    const connection = (navigator as Navigator & { connection?: ConnectionInfo & EventTarget }).connection;
    const update = () => setPreloadAllowed(allowVideoPreload(connection));
    update();
    connection?.addEventListener("change", update);
    return () => connection?.removeEventListener("change", update);
  }, []);
  // Where each video was paused, so it resumes there instead of from the start.
  const positionsRef = useRef(feedCache.positions);
  const blocked = useBlockedIds();
  const nativeFeed = useNativeFeedAds(Boolean(commentVideo) || Boolean(viewerVideo) || interstitialOpen || authModalOpen);
  const feedItems = withNativeAds(videos.filter(video => !blocked.has(video.user_id)), Boolean(nativeFeed));
  const warmIndices = new Set(preloadAllowed ? feedItems.map((item, index) => ({ item, index }))
    .filter(({ item, index }) => index > activeIndex && item.kind === "video" && (!item.video.post_type || item.video.post_type === "video"))
    .slice(0, 3).map(({ index }) => index) : []);

  const itemHeight = () => feedRef.current?.querySelector<HTMLElement>(".snap-feed-item")?.offsetHeight || window.innerHeight - 64;
  const scrollToIndex = (i: number) => window.scrollTo({ top: TOP_GAP + i * itemHeight(), behavior: "instant" as ScrollBehavior });

  // Play only the current video. Videos far away drop their file from memory but stay on the page.
  useEffect(() => {
    feedRef.current?.querySelectorAll("video").forEach((video) => {
      const i = Number(video.dataset["index"]);
      if (!viewerVideo && i === activeIndex && video.dataset["userPaused"] !== "true") void video.play().catch(() => {});
      else if (!video.paused) video.pause();
      if (Math.abs(i - activeIndex) > 1 && !video.getAttribute("src") && video.currentSrc) video.load();
    });
  }, [activeIndex, videos, failedIds, viewerVideo]);

  useEffect(() => { feedCache.videos = videos; }, [videos]);
  useEffect(() => {
    feedCache.index = activeIndex;
  }, [activeIndex, feedItems.length]);

  // The page scrolls with snapping only while the feed is open.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("feed-snap");
    let cancelled = false;
    if (feedCache.videos.length > 0) {
      requestAnimationFrame(() => scrollToIndex(feedCache.index));
    } else {
      void (async () => {
        await loadPage();
        if (cancelled) return;
        // A fresh app open always starts at the newest video.
        const target = 0;
        feedCache.index = target;
        setActiveIndex(target);
        setFeedLoading(false);
        requestAnimationFrame(() => scrollToIndex(target));
      })();
    }
    return () => { cancelled = true; root.classList.remove("feed-snap"); };
  }, []);

  // Block the downward drag at the first video so nothing can treat it as pull-to-refresh.
  useEffect(() => {
    let startY = 0;
    const onStart = (e: TouchEvent) => { startY = e.touches[0]?.clientY ?? 0; };
    const onMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY ?? 0;
      const inFeed = e.target instanceof Node && feedRef.current?.contains(e.target);
      if (inFeed && y > startY && window.scrollY <= TOP_GAP + 1 && e.cancelable) e.preventDefault();
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: false });
    return () => { document.removeEventListener("touchstart", onStart); document.removeEventListener("touchmove", onMove); };
  }, []);

  const loadPage = (): Promise<void> => {
    if (feedCache.inflight) return feedCache.inflight;
    if (feedCache.exhausted) return Promise.resolve();
    feedCache.inflight = fetchPage().finally(() => { feedCache.inflight = null; });
    return feedCache.inflight;
  };
  useEffect(() => {
    const refresh = () => {
      setVideos([]);
      setActiveIndex(0);
      void loadPage().then(() => scrollToIndex(0));
    };
    window.addEventListener("sidoo-feed-refresh", refresh);
    return () => window.removeEventListener("sidoo-feed-refresh", refresh);
  }, []);
  useEffect(() => {
    const removed = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      const before = feedItems.slice(0, activeIndex).filter(item => item.kind === 'video' && item.video.id === id).length;

      setVideos(feedCache.videos);
      const next = Math.max(0, Math.min(activeIndex - before, feedCache.videos.length - 1));
      setActiveIndex(next);
      requestAnimationFrame(() => scrollToIndex(next));
    };
    window.addEventListener('sidoo-video-deleted', removed);
    return () => window.removeEventListener('sidoo-video-deleted', removed);
  }, [activeIndex, feedItems]);
  const fetchPage = async () => {
    loadingMoreRef.current = true;
    const offset = feedCache.offset;
    try {
      setFeedError('');
      const { data: page, error } = initialId && query && !ownerId ? await supabase.rpc('search_social_videos', { p_query: query, p_offset: feedCache.offset, p_limit: FEED_PAGE }) : await supabase.rpc('browse_social_videos', { p_following: following, ...(ownerId ? { p_owner: ownerId } : {}), p_query: query ?? '', p_offset: feedCache.offset, p_limit: FEED_PAGE });
      if (error) throw new Error(error.message);
      feedCache.offset += page?.length ?? 0;
      if (!page || page.length < FEED_PAGE) feedCache.exhausted = true;
      let data = page ?? [];
      if (initialId && offset === 0 && /^[0-9a-f-]{36}$/i.test(initialId)) {
        const { data: selected, error: selectedError } = await supabase.from('discovery_videos').select('id,user_id,title,description,hashtags,category,music_name,video_url,storage_path,views_count,likes_count,comments_count,shares_count,saves_count,created_at,featured_until,post_type').eq('id', initialId).maybeSingle();
        if (selectedError) throw new Error(selectedError.message);
        if (selected?.id && selected.user_id) data = [selected as NonNullable<typeof page>[number], ...data.filter(v => v.id !== initialId)];
      }
      if (data && data.length > 0) {
        const {data:thumbs}=await supabase.from('discovery_videos').select('id,thumbnail_url').in('id',data.flatMap(v=>v.id?[v.id]:[]));
        const thumbnailById=new Map((thumbs??[]).map(v=>[v.id,v.thumbnail_url]));
        const authorIds = Array.from(new Set(data.map((v) => v.user_id)));
        const { data: authors } = await supabase
          .from("profiles_public")
          .select("id, display_name, username, is_verified, avatar_url")
          .in("id", authorIds);
        const authorById = new Map((authors ?? []).map((a) => [a.id, a] as const));

        const resolved: FeedVideo[] = await Promise.all(
          data.filter((v): v is typeof v & { id: string; user_id: string } => Boolean(v.id && v.user_id)).map(async (v) => {
            let finalUrl = v.video_url ?? "";
            if (v.storage_path) {
              const { data: signed } = await supabase.storage
                .from("videos")
                .createSignedUrl(v.storage_path, 21600);
              if (signed?.signedUrl) finalUrl = signed.signedUrl;
            }
            const p = authorById.get(v.user_id) ?? null;
            return {
              featured_until: v.featured_until,
              post_type: v.post_type === "text" || v.post_type === "photo" ? v.post_type : "video",
              thumbnail_url: thumbnailById.get(v.id) ?? null,
              id: v.id,
              user_id: v.user_id,
              title: v.title ?? "",
              description: v.description ?? "",
              hashtags: v.hashtags ?? [],
              category: v.category ?? "",
              music_name: v.music_name ?? "Original Sound",
              video_url: finalUrl,
              views_count: v.views_count ?? 0,
              likes_count: v.likes_count ?? 0,
              comments_count: v.comments_count ?? 0,
              shares_count: v.shares_count ?? 0,
              saves_count: v.saves_count ?? 0,
              creator_name: p?.display_name || "Sidoo Creator",
              creator_username: p?.username || "creator",
              creator_verified: Boolean(p?.is_verified),
              creator_avatar: p?.avatar_url ?? null,
            };
          }),
        );
        const seen = new Set(feedCache.videos.map((v) => v.id));
        feedCache.videos = [...feedCache.videos, ...resolved.filter((v) => !seen.has(v.id))];
        setVideos(feedCache.videos);
      }
    } catch (cause) { setFeedError(cause instanceof Error ? cause.message : "Videos could not be loaded."); } finally { loadingMoreRef.current = false; setFeedLoading(false); }
  };
  useEffect(() => {
    if (videos.length > 0 && activeIndex >= feedItems.length - 3) void loadPage();
  }, [activeIndex, feedItems.length, videos.length]);

  useEffect(() => {
    if (!user) { checkedIds.current.clear(); setLikedIds(new Set()); setSavedIds(new Set()); setFollowedIds(new Set()); return; }
    const fresh = videos.filter((v) => !checkedIds.current.has(v.id));
    if (fresh.length === 0) return;
    fresh.forEach((v) => checkedIds.current.add(v.id));
    const ids = fresh.map((v) => v.id);
    const authors = Array.from(new Set(fresh.map((v) => v.user_id)));
    void Promise.all([
      supabase.from("video_likes").select("video_id").eq("user_id", user.id).in("video_id", ids),
      supabase.from("video_saves").select("video_id").eq("user_id", user.id).in("video_id", ids),
      supabase.from("follows").select("following_id").eq("follower_id", user.id).in("following_id", authors),
    ]).then(([l, sv, f]) => {
      setLikedIds((p) => new Set([...p, ...(l.data ?? []).map((r) => r.video_id)]));
      setSavedIds((p) => new Set([...p, ...(sv.data ?? []).map((r) => r.video_id)]));
      setFollowedIds((p) => new Set([...p, ...(f.data ?? []).map((r) => r.following_id)]));
    });
  }, [user, videos]);

  const bump = (id: string, key: "likes_count" | "saves_count" | "comments_count" | "shares_count", delta: number) =>
    setVideos((prev) => prev.map((v) => (v.id === id ? { ...v, [key]: Math.max(0, v[key] + delta) } : v)));

  useEffect(() => {
    const onScroll = () => {
      if (feedItems.length === 0) return;
      const h = itemHeight();
      if (!h) return;
      const idx = Math.max(0, Math.min(Math.round((window.scrollY - TOP_GAP) / h), feedItems.length - 1));
      if (idx !== activeIndex) {
        setActiveIndex(idx);
        const item = feedItems[idx];
        const isVideo = item?.kind === "video" && (!item.video.post_type || item.video.post_type === "video");
        if (isVideo) scrollCountRef.current += 1;
        if (isVideo && canShowAd(appSettings, isVip, "interstitial") && adUnitId(appSettings, "interstitial") && shouldShowInterstitial(scrollCountRef.current, appSettings?.video_ad_interval ?? 3)) {
          setInterstitialOpen(true);
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [activeIndex, feedItems.length, appSettings, isVip]);

  const viewedIds = useRef(new Set<string>());
  const handleView = async (video: FeedVideo) => {
    if (video.is_sample || (video.post_type && video.post_type !== "video") || viewedIds.current.has(video.id)) return;
    viewedIds.current.add(video.id);
    const { data } = await supabase.rpc("record_video_view", { p_video_id: video.id });
    if (typeof data === "number" && data > 0) setVideos((prev) => prev.map((v) => (v.id === video.id ? { ...v, views_count: data } : v)));
  };

  const handleLike = async (video: FeedVideo) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const already = likedIds.has(video.id);
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (already) next.delete(video.id);
      else next.add(video.id);
      return next;
    });
    bump(video.id, "likes_count", already ? -1 : 1);
    if (video.is_sample) return;
    const { error } = already
      ? await supabase.from("video_likes").delete().eq("video_id", video.id).eq("user_id", user.id)
      : await supabase.from("video_likes").upsert({ video_id: video.id, user_id: user.id }, { onConflict: "video_id,user_id", ignoreDuplicates: true });
    if (error) toast.error("Could not save your like");
  };

  const handleSave = async (video: FeedVideo) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const already = savedIds.has(video.id);
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (already) next.delete(video.id);
      else next.add(video.id);
      return next;
    });
    bump(video.id, "saves_count", already ? -1 : 1);
    if (!video.is_sample) {
      const { error } = already
        ? await supabase.from("video_saves").delete().eq("video_id", video.id).eq("user_id", user.id)
        : await supabase.from("video_saves").upsert({ video_id: video.id, user_id: user.id }, { onConflict: "video_id,user_id", ignoreDuplicates: true });
      if (error) { toast.error("Could not save video"); return; }
    }
    toast.success(already ? "Removed from saved" : "Video saved!");
  };

  const handleShare = async (video: FeedVideo) => {
    let result;
    try { result = await shareSidoo(); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not share Sidoo"); return; }
    if (result === "cancelled") return;
    if (!video.is_sample) { bump(video.id, "shares_count", 1); await supabase.rpc("record_video_share", { p_video_id: video.id }); }
    toast.success(result === "copied" ? "Sidoo link copied!" : "Sidoo shared!");
  };

  const handleFollow = async (video: FeedVideo) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (video.user_id === user.id) return;
    const already = followedIds.has(video.user_id);
    setFollowedIds((prev) => {
      const next = new Set(prev);
      if (already) next.delete(video.user_id);
      else next.add(video.user_id);
      return next;
    });
    if (!video.is_sample) {
      try { await setFollow(user.id, video.user_id, !already); }
      catch { setFollowedIds(prev => { const next = new Set(prev); if (already) next.add(video.user_id); else next.delete(video.user_id); return next; }); toast.error('Could not update follow'); return; }
      if (following && already) { setVideos(prev => prev.filter(v => v.user_id !== video.user_id)); setActiveIndex(0); requestAnimationFrame(() => scrollToIndex(0)); }
    }
    toast.success(already ? "Unfollowed" : `Following @${video.creator_username}`);
  };

  const handleReport = async (video: FeedVideo) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!video.is_sample) {
      await supabase.from("video_reports").insert({
        video_id: video.id,
        user_id: user.id,
        reason: "Community guideline violation",
      });
    }
    toast.info("Video reported to the Sidoo Team for review.");
  };

  const setCommentCount = (id: string, count: number) =>
    setVideos((prev) => prev.map((v) => (v.id === id && v.comments_count !== count ? { ...v, comments_count: count } : v)));

  return (
    <div className="relative w-full bg-background">
      {/* Top Floating Bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 mx-auto flex max-w-lg items-center justify-between px-4 pt-3">
        <div className="pointer-events-auto">{initialId ? <SocialBack /> : <Link to="/search" aria-label="Search" className="flex h-9 w-9 items-center justify-center rounded-full bg-background/70"><Search className="h-5 w-5" /></Link>}</div>
        {initialId ? <span className="rounded-full bg-background/70 px-3 py-1 text-xs font-bold">Sidoo</span> : <div role="tablist" aria-label="Home feed" className="pointer-events-auto flex rounded-full bg-background/70 p-1 text-xs font-bold backdrop-blur-md">
          <Link to="/" search={{ feed: 'following' }} role="tab" aria-selected={following} className={`rounded-full px-3 py-2 ${following ? 'bg-secondary text-foreground' : 'text-muted-foreground'}`}>Following</Link>
          <Link to="/" search={{ feed: 'for-you' }} role="tab" aria-selected={!following} className={`rounded-full px-3 py-2 ${!following ? 'bg-secondary text-foreground' : 'text-muted-foreground'}`}>For You</Link>
        </div>}
        <div className="pointer-events-auto flex items-center gap-2"><NotificationBell /></div>
      </div>

      {/* Vertical Snap Scroll Feed */}
      <div ref={feedRef} className="w-full pb-16" style={{ paddingTop: TOP_GAP }}>
        {videos.length === 0 && <div className="flex h-[calc(100svh-4rem)] flex-col items-center justify-center px-6 text-center"><h1 className="font-display text-5xl font-bold text-foreground">Sidoo</h1><p className="mt-4 text-sm text-muted-foreground">{feedLoading ? 'Loading videos…' : feedError || (following ? 'Follow people to see their videos here' : initialId ? 'This video is not available.' : 'No videos yet')}</p>{!feedLoading && (feedError ? <Button className="mt-5" onClick={() => void loadPage()}>Retry</Button> : <Button asChild className="mt-5">{following ? <Link to="/search">Search</Link> : <Link to="/upload">Upload a video</Link>}</Button>)}</div>}
        {videos.length > 0 && feedError && <div className="fixed left-4 top-16 z-40 rounded-lg bg-card p-3 text-xs" role="alert">{feedError}<Button size="sm" onClick={() => void loadPage()}>Retry</Button></div>}
        {feedItems.map((item, idx) => {
          if (item.kind === "native") return nativeFeed ? <NativeFeedAd key={item.slotKey} feed={nativeFeed} slotKey={item.slotKey} /> : null;
          const { video } = item;
          const liked = likedIds.has(video.id);
          const saved = savedIds.has(video.id);
          const followed = followedIds.has(video.user_id);

          const near = idx === activeIndex || warmIndices.has(idx);
          const failed = failedIds.has(video.id);

          return (
            <SlideBoundary key={video.id}><RenderSlide render={() => (
            <div className="snap-feed-item relative flex h-[calc(100svh-4rem)] w-full items-center justify-center bg-background">
              {video.post_type === "text" ? (
                <div role="button" aria-label="Open text post" tabIndex={0} onClick={() => setViewerVideo(video)} onKeyDown={e => { if(e.key === "Enter")setViewerVideo(video); }} className="flex h-full w-full items-center justify-center px-6 pb-44 pt-20 pr-20">
                  <p className="max-h-full overflow-y-auto whitespace-pre-wrap break-words text-xl font-semibold leading-relaxed text-foreground">{video.title}</p>
                </div>
              ) : failed ? (<div className="relative h-full w-full"><PostThumbnail post={video} enabled={near} fit="contain"/><div className="absolute inset-x-0 top-24 flex justify-center"><Button variant="secondary" size="sm" onClick={() => setFailedIds(p => {const next = new Set(p);next.delete(video.id);return next;})}>Retry</Button></div></div>) : video.post_type === "photo" ? (
                <><MediaBackdrop src={near ? video.video_url : undefined} /><img onClick={() => setViewerVideo(video)} onError={() => setFailedIds(p => new Set(p).add(video.id))} src={near ? video.video_url : undefined} alt="Photo post" width={1080} height={1440} loading={idx === activeIndex ? "eager" : "lazy"} fetchPriority={idx === activeIndex ? "high" : "auto"} className="relative h-full w-full object-contain" /></>
              ) : (
              <FeedPlayback
                index={idx}
                thumbnailUrl={video.thumbnail_url??null}
                active={idx === activeIndex && !viewerVideo}
                onOpen={time => { positionsRef.current.set(video.id,time);setViewerVideo(video); }}
                warm={warmIndices.has(idx)}
                onStreamFailed={() => setFailedIds((p) => new Set(p).add(video.id))}
                {...(near ? { src: video.video_url } : {})}
                preload={idx === activeIndex ? "auto" : "none"}
                onLoadedMetadata={(e) => {
                  const t = positionsRef.current.get(video.id);
                  if (t && t < e.currentTarget.duration - 0.5) e.currentTarget.currentTime = t;
                }}
                onPause={(e) => { if (e.currentTarget.currentTime > 0) positionsRef.current.set(video.id, e.currentTarget.currentTime); }}
                onError={(e) => { if (!/\.m3u8(?:\?|$)/i.test(video.video_url) && e.currentTarget.getAttribute("src")) setFailedIds((p) => new Set(p).add(video.id)); }}
                onTimeUpdate={(e) => {
                  const v = e.currentTarget;
                  if (v.currentTime >= 3) void handleView(video);
                }}
              />
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-14 top-0 bg-gradient-to-t from-background/90 via-transparent to-background/30" />

              {/* Right Action Rail */}
              <div className="absolute bottom-24 right-3 z-20 flex flex-col items-center gap-4">
                {video.user_id !== user?.id && <button
                  type="button"
                  onClick={() => void handleFollow(video)}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="bg-sidoo-gradient flex h-11 w-11 items-center justify-center rounded-full text-primary-foreground shadow-lg">
                    <UserPlus className="h-5 w-5" />
                  </span>
                  <span className="text-[11px] font-semibold">{followed ? "Following" : "Follow"}</span>
                </button>}
                <DeleteVideo id={video.id} ownerId={video.user_id} />

                <button
                  type="button"
                  aria-label={liked ? "Unlike video" : "Like video"}
                  onClick={() => void handleLike(video)}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-background/60 backdrop-blur-md">
                    <Heart className={`h-6 w-6 ${liked ? "fill-primary text-primary" : "text-foreground"}`} />
                  </span>
                  <span className="text-[11px] font-semibold">{video.likes_count}</span>
                </button>

                <button
                  type="button"
                  aria-label="Comments"
                  onClick={() => setCommentVideo(video)}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-background/60 backdrop-blur-md">
                    <MessageCircle className="h-6 w-6 text-foreground" />
                  </span>
                  <span className="text-[11px] font-semibold">{video.comments_count}</span>
                </button>

                <button
                  type="button"
                  aria-label={saved ? "Unsave video" : "Save video"}
                  onClick={() => void handleSave(video)}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-background/60 backdrop-blur-md">
                    <Bookmark className={`h-6 w-6 ${saved ? "fill-sidoo-gold text-sidoo-gold" : "text-foreground"}`} />
                  </span>
                  <span className="text-[11px] font-semibold">{video.saves_count}</span>
                </button>

                <button
                  type="button"
                  aria-label="Share video"
                  onClick={() => void handleShare(video)}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-background/60 backdrop-blur-md">
                    <Share2 className="h-6 w-6 text-foreground" />
                  </span>
                  <span className="text-[11px] font-semibold">{video.shares_count || "Share"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleReport(video)}
                  className="flex flex-col items-center gap-1 text-muted-foreground hover:text-destructive"
                  aria-label="Report video"
                >
                  <Flag className="h-5 w-5" />
                </button>
                {!video.is_sample && <ReportBlockButtons userId={video.user_id} username={video.creator_username} compact />}
              </div>

              {/* Bottom Left Creator & Caption */}
              <div className="absolute bottom-20 left-4 right-20 z-20 space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <ProfileLink userId={video.user_id} name={video.creator_name || video.creator_username} className="flex items-center gap-1.5">
                    <UserAvatar size="sm" name={video.creator_name || video.creator_username} url={video.user_id === user?.id ? (profile?.avatar_url ?? null) : video.creator_avatar} />
                    <span className="text-sm font-bold text-foreground">@{video.creator_username}</span>
                  </ProfileLink>
                  {video.creator_verified && <BadgeCheck className="h-4 w-4 text-sidoo-cyan" />}
                </div>
                {video.post_type !== "text" && <p className="text-sm font-semibold text-foreground">{video.title}</p>}
                <p className="line-clamp-2 text-xs text-muted-foreground">{video.description}</p>
                <div className="flex flex-wrap gap-1.5 text-xs font-medium text-sidoo-cyan">
                  {video.hashtags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
                {(!video.post_type || video.post_type === "video") && <div className="flex items-center gap-1.5 text-xs text-foreground/90">
                  <Music2 className="h-3.5 w-3.5" />
                  <span className="truncate">{video.music_name}</span>
                </div>}
              </div>
            </div>
            )} /></SlideBoundary>
          );
        })}
      </div>

      {/* Home Feed Bottom AdMob Banner */}
      <div className="fixed inset-x-0 bottom-16 z-30 mx-auto max-w-lg px-2 pb-1">
        <AdMobBanner placement="Home Feed" />
      </div>

      {/* Interstitial Ad every 3 videos */}
      <AdMobInterstitialModal open={interstitialOpen} onClose={() => setInterstitialOpen(false)} />

      {viewerVideo && <MediaViewer initialId={viewerVideo.id} items={[{
        id: viewerVideo.id, kind: viewerVideo.post_type ?? 'video', url: viewerVideo.video_url,thumbnailUrl:viewerVideo.thumbnail_url??null, text: viewerVideo.title,
        position: positionsRef.current.get(viewerVideo.id) ?? 0,
        footer: <div className="flex items-center gap-3"><ProfileLink userId={viewerVideo.user_id} name={viewerVideo.creator_name || viewerVideo.creator_username}><UserAvatar size="sm" name={viewerVideo.creator_name || viewerVideo.creator_username} url={viewerVideo.creator_avatar} /></ProfileLink><ProfileLink userId={viewerVideo.user_id} name={viewerVideo.creator_name || viewerVideo.creator_username}><span>{viewerVideo.creator_name || viewerVideo.creator_username}</span></ProfileLink><Button aria-label={likedIds.has(viewerVideo.id) ? 'Unlike post' : 'Like post'} variant="ghost" onClick={() => void handleLike(viewerVideo)}><Heart className={likedIds.has(viewerVideo.id) ? 'fill-primary text-primary' : ''} /></Button><Button aria-label="Post comments" variant="ghost" onClick={() => setCommentVideo(viewerVideo)}><MessageCircle /></Button>{commentVideo && <CommentsSheet videoId={commentVideo.id} videoOwnerId={commentVideo.user_id} onClose={() => setCommentVideo(null)} onCount={count => setCommentCount(commentVideo.id,count)} />}</div>
      } satisfies ViewerItem]} onPosition={(id,time) => {
        positionsRef.current.set(id,time);
        const media = feedRef.current?.querySelector<HTMLVideoElement>(`video[data-index="${activeIndex}"]`);
        if(media && Math.abs(media.currentTime-time)>0.5) media.currentTime = time;
      }} onClose={() => setViewerVideo(null)} />}

      {/* Comments Drawer */}
      {commentVideo && !viewerVideo && (
        <CommentsSheet
          videoId={commentVideo.id}
          videoOwnerId={commentVideo.user_id}
          onClose={() => setCommentVideo(null)}
          onCount={(count) => setCommentCount(commentVideo.id, count)}
        />
      )}
    </div>
  );
}