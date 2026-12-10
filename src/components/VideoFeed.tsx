import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  Bookmark,
  Coins,
  Flag,
  Heart,
  MessageCircle,
  Music2,
  Share2,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { recordReferralVideoWatch } from "@/lib/earning.functions";
import { BoostBadge, PostBoostMenu } from "@/components/BoostControls";
import { EarningStatusBanner } from "@/components/EarningStatusBanner";
import { useApp } from "@/lib/app-context";
import { ReportBlockButtons, useBlockedIds } from "@/components/SafetyActions";
import { AdMobBanner, AdMobInterstitialModal } from "@/components/AdMobComponents";
import { canShowAd, shouldShowInterstitial } from "@/lib/ad-rules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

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
  boost_expires_at?: string | null;
  is_sample?: boolean;
}


const FEED_PAGE = 8;
// The page itself scrolls (not an inner box) and never rests at the very top, so phone
// app wrappers and browsers never see a "pull down to refresh" gesture on the feed.
const TOP_GAP = 2;
const POSITION_KEY = "sidoo.feed.position";
// Lives for the whole app session so the feed keeps its videos and position across pages.
const feedCache: { videos: FeedVideo[]; index: number; exhausted: boolean; inflight: Promise<void> | null } = { videos: [], index: 0, exhausted: false, inflight: null };

function readSavedPosition(): { id: string; index: number } | null {
  try {
    const raw = window.localStorage.getItem(POSITION_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as { id?: unknown; index?: unknown };
    return typeof v.id === "string" && typeof v.index === "number" ? { id: v.id, index: v.index } : null;
  } catch { return null; }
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

export function VideoFeed() {
  const {
    user,
    profile,
    appSettings,
    isVip,
    setAuthModalOpen,
  } = useApp();

  const referralWatch = useServerFn(recordReferralVideoWatch);
  const loadingMoreRef = useRef(false);
  const [videos, setVideos] = useState<FeedVideo[]>(feedCache.videos);
  const [activeIndex, setActiveIndex] = useState(feedCache.index);
  const [muted, setMuted] = useState(true);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [followedIds, setFollowedIds] = useState<Set<string>>(new Set());
  const [interstitialOpen, setInterstitialOpen] = useState(false);
  const [commentVideoId, setCommentVideoId] = useState<string | null>(null);
  const [comments, setComments] = useState<{ id: string; content: string; username: string }[]>([]);
  const [commentText, setCommentText] = useState("");
  const scrollCountRef = useRef(0);
  const feedRef = useRef<HTMLDivElement>(null);
  const completedIds = useRef(new Set<string>());
  const checkedIds = useRef(new Set<string>());
  const [feedLoading, setFeedLoading] = useState(feedCache.videos.length === 0);
  const [failedIds, setFailedIds] = useState<Set<string>>(new Set());
  // Where each video was paused, so it resumes there instead of from the start.
  const positionsRef = useRef(new Map<string, number>());
  const blocked = useBlockedIds();
  const feedItems = videos.filter(video => !blocked.has(video.user_id)).map(video => ({ kind: "video" as const, video }));

  const itemHeight = () => feedRef.current?.querySelector<HTMLElement>(".snap-feed-item")?.offsetHeight || window.innerHeight - 64;
  const scrollToIndex = (i: number) => window.scrollTo({ top: TOP_GAP + i * itemHeight(), behavior: "instant" as ScrollBehavior });

  // Play only the current video. Videos far away drop their file from memory but stay on the page.
  useEffect(() => {
    feedRef.current?.querySelectorAll("video").forEach((video) => {
      const i = Number(video.dataset["index"]);
      if (i === activeIndex) void video.play().catch(() => {});
      else if (!video.paused) video.pause();
      if (Math.abs(i - activeIndex) > 1 && !video.getAttribute("src") && video.currentSrc) video.load();
    });
  }, [activeIndex, videos, failedIds]);

  useEffect(() => { feedCache.videos = videos; }, [videos]);
  useEffect(() => {
    feedCache.index = activeIndex;
    const current = feedItems[activeIndex]?.video;
    if (current) { try { window.localStorage.setItem(POSITION_KEY, JSON.stringify({ id: current.id, index: activeIndex })); } catch { /* storage full or blocked */ } }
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
        const saved = readSavedPosition();
        await loadPage();
        let target = 0;
        for (let tries = 0; saved && tries < 10; tries++) {
          const found = feedCache.videos.findIndex((v) => v.id === saved.id);
          if (found >= 0) { target = found; break; }
          if (feedCache.exhausted || feedCache.videos.length > saved.index) { target = Math.min(saved.index, feedCache.videos.length - 1); break; }
          await loadPage();
        }
        if (cancelled) return;
        target = Math.max(0, target);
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
  const fetchPage = async () => {
    loadingMoreRef.current = true;
    const offset = feedCache.videos.length;
    try {
      const { data } = await supabase
        .from("discovery_videos")
        .select("id, user_id, title, description, hashtags, category, music_name, video_url, storage_path, views_count, likes_count, comments_count, shares_count, saves_count, boost_expires_at")
        .order("boost_expires_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .range(offset, offset + FEED_PAGE - 1);
      if (!data || data.length < FEED_PAGE) feedCache.exhausted = true;

      if (data && data.length > 0) {
        const authorIds = Array.from(new Set(data.map((v) => v.user_id)));
        const { data: authors } = await supabase
          .from("profiles_public")
          .select("id, display_name, username, is_verified")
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
              boost_expires_at: v.boost_expires_at,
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
            };
          }),
        );
        const seen = new Set(feedCache.videos.map((v) => v.id));
        feedCache.videos = [...feedCache.videos, ...resolved.filter((v) => !seen.has(v.id))];
        setVideos(feedCache.videos);
      }
    } finally { loadingMoreRef.current = false; }
  };
  useEffect(() => {
    if (videos.length > 0 && activeIndex >= videos.length - 3) void loadPage();
  }, [activeIndex, videos.length]);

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
        scrollCountRef.current += 1;
        if (canShowAd(appSettings, isVip, "interstitial") && shouldShowInterstitial(scrollCountRef.current, appSettings?.video_ad_interval ?? 3)) {
          setInterstitialOpen(true);
        }
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [activeIndex, feedItems.length, appSettings, isVip]);

  const handleWatchComplete = async (video: FeedVideo) => {
    if (completedIds.current.has(video.id)) return;
    completedIds.current.add(video.id);
    if (!user) return;
    await referralWatch({ data: { videoId: video.id } }).catch(() => {});
    if (!video.is_sample) await supabase.rpc("record_video_view", { p_video_id: video.id });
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
    const url = `${window.location.origin}/?v=${video.id}`;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url).catch(() => {});
    }
    if (!video.is_sample) { bump(video.id, "shares_count", 1); await supabase.rpc("record_video_share", { p_video_id: video.id }); }
    toast.success("Video link copied!");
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
      const { error } = already
        ? await supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", video.user_id)
        : await supabase.from("follows").upsert({ follower_id: user.id, following_id: video.user_id }, { onConflict: "follower_id,following_id", ignoreDuplicates: true });
      if (error) { toast.error("Could not update follow"); return; }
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
    toast.info("Video reported to Sidoo Admin for review.");
  };

  const openComments = async (video: FeedVideo) => {
    setCommentVideoId(video.id);
    if (video.is_sample) {
      setComments([
        { id: "c1", username: "ali_pk", content: "Amazing video!" },
        { id: "c2", username: "sara_yt", content: "Love this creator!" },
      ]);
      return;
    }
    const { data } = await supabase
      .from("video_comments")
      .select("id, content, user_id")
      .eq("video_id", video.id)
      .order("created_at", { ascending: false });

    const commenterIds = Array.from(new Set((data ?? []).map((c) => c.user_id)));
    const commenterById = new Map<string, string>();
    if (commenterIds.length > 0) {
      const { data: authors } = await supabase
        .from("profiles_public")
        .select("id, username")
        .in("id", commenterIds);
      (authors ?? []).forEach((a) => {
        if (a.id) commenterById.set(a.id, a.username ?? "user");
      });
    }

    setComments(
      (data ?? []).map((c) => ({
        id: c.id,
        content: c.content,
        username: commenterById.get(c.user_id) ?? "user",
      })),
    );
  };

  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!commentText.trim() || !commentVideoId) return;
    const isSample = commentVideoId.startsWith("sample-");
    if (!isSample) {
      bump(commentVideoId, "comments_count", 1);
      await supabase.from("video_comments").insert({
        video_id: commentVideoId,
        user_id: user.id,
        content: commentText.trim(),
      });
    }
    setComments((prev) => [
      { id: crypto.randomUUID(), username: profile?.username ?? "you", content: commentText.trim() },
      ...prev,
    ]);
    setCommentText("");
  };

  return (
    <div className="relative w-full bg-background">
      {/* Top Floating Bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 mx-auto flex max-w-lg items-center justify-between px-4 pt-3">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-background/70 px-3 py-1.5 text-xs font-bold backdrop-blur-md">
          <Coins className="h-4 w-4 text-sidoo-gold" />
          <span>{profile?.coins_balance ?? 0}</span>
        </div>
        <span className="rounded-full bg-background/70 px-3 py-1 text-xs font-bold tracking-wide text-foreground backdrop-blur-md">
          Sidoo • For You
        </span>
        <button
          type="button"
          onClick={() => setMuted(!muted)}
          className="pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full bg-background/70 text-foreground backdrop-blur-md"
          aria-label={muted ? "Unmute" : "Mute"}
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>

      <div className="fixed inset-x-4 top-16 z-30 mx-auto max-w-lg"><EarningStatusBanner /></div>
      {/* Vertical Snap Scroll Feed */}
      <div ref={feedRef} className="w-full pb-16" style={{ paddingTop: TOP_GAP }}>
        {videos.length === 0 && <div className="flex h-[calc(100svh-4rem)] flex-col items-center justify-center px-6 text-center"><h1 className="font-display text-5xl font-bold text-foreground">Sidoo</h1><p className="mt-4 text-sm text-muted-foreground">{feedLoading ? "Loading videos…" : "No videos yet"}</p>{!feedLoading && <Button asChild className="mt-5"><Link to="/upload">Upload a video</Link></Button>}</div>}
        {feedItems.map((item, idx) => {
          const { video } = item;
          const liked = likedIds.has(video.id);
          const saved = savedIds.has(video.id);
          const followed = followedIds.has(video.user_id);

          const near = Math.abs(idx - activeIndex) <= 1;
          const failed = failedIds.has(video.id);

          return (
            <SlideBoundary key={video.id}><RenderSlide render={() => (
            <div className="snap-feed-item relative flex h-[calc(100svh-4rem)] w-full items-center justify-center bg-background">
              {failed ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
                  <p className="text-sm text-muted-foreground">This video couldn't load.</p>
                  <Button variant="outline" size="sm" onClick={() => setFailedIds((p) => { const n = new Set(p); n.delete(video.id); return n; })}>Try again</Button>
                </div>
              ) : (
              <video
                data-index={idx}
                src={near ? video.video_url : undefined}
                className="h-full w-full object-cover"
                preload={idx === activeIndex || idx === activeIndex + 1 ? "auto" : near ? "metadata" : "none"}
                muted={muted}
                playsInline
                onLoadedMetadata={(e) => {
                  const t = positionsRef.current.get(video.id);
                  if (t && t < e.currentTarget.duration - 0.5) e.currentTarget.currentTime = t;
                }}
                onPause={(e) => { if (e.currentTarget.currentTime > 0) positionsRef.current.set(video.id, e.currentTarget.currentTime); }}
                onError={(e) => { if (e.currentTarget.getAttribute("src")) setFailedIds((p) => new Set(p).add(video.id)); }}
                onEnded={() => void handleWatchComplete(video)}
                onTimeUpdate={(e) => {
                  const v = e.currentTarget;
                  if (v.duration > 0 && v.currentTime >= v.duration - 0.2) {
                    void handleWatchComplete(video);
                  }
                }}
              />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-background/30" />

              {/* Right Action Rail */}
              <div className="absolute bottom-24 right-3 z-20 flex flex-col items-center gap-4">
                <button
                  type="button"
                  onClick={() => void handleFollow(video)}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="bg-sidoo-gradient flex h-11 w-11 items-center justify-center rounded-full text-primary-foreground shadow-lg">
                    <UserPlus className="h-5 w-5" />
                  </span>
                  <span className="text-[11px] font-semibold">{followed ? "Following" : "Follow"}</span>
                </button>

                <button
                  type="button"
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
                  onClick={() => void openComments(video)}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-background/60 backdrop-blur-md">
                    <MessageCircle className="h-6 w-6 text-foreground" />
                  </span>
                  <span className="text-[11px] font-semibold">{video.comments_count}</span>
                </button>

                <button
                  type="button"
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
                  <span className="text-sm font-bold text-foreground">@{video.creator_username}</span>
                  <BoostBadge kind="post" expiresAt={video.boost_expires_at ?? null} />
                  {video.creator_verified && <BadgeCheck className="h-4 w-4 text-sidoo-cyan" />}
                </div>
                <p className="text-sm font-semibold text-foreground">{video.title}</p>
                {video.user_id === user?.id && <div className="flex items-center gap-2"><PostBoostMenu videoId={video.id} /><Link to="/post/$videoId" params={{ videoId: video.id }} className="text-xs font-bold text-primary">Post Earnings</Link></div>}
                <p className="line-clamp-2 text-xs text-muted-foreground">{video.description}</p>
                <div className="flex flex-wrap gap-1.5 text-xs font-medium text-sidoo-cyan">
                  {video.hashtags.map((tag) => (
                    <span key={tag}>{tag}</span>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-foreground/90">
                  <Music2 className="h-3.5 w-3.5" />
                  <span className="truncate">{video.music_name}</span>
                </div>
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

      {/* Comments Drawer */}
      {commentVideoId && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-background/70 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-t-2xl border-t border-border bg-card p-4">
            <div className="flex items-center justify-between pb-3">
              <h3 className="text-sm font-bold text-foreground">Comments</h3>
              <button type="button" onClick={() => setCommentVideoId(null)}>
                <X className="h-5 w-5 text-muted-foreground" />
              </button>
            </div>
            <div className="max-h-60 space-y-3 overflow-y-auto py-2">
              {comments.map((c) => (
                <div key={c.id} className="rounded-lg bg-secondary/70 p-2.5 text-xs">
                  <span className="font-bold text-foreground">@{c.username}</span>
                  <p className="mt-0.5 text-muted-foreground">{c.content}</p>
                </div>
              ))}
            </div>
            <form onSubmit={submitComment} className="mt-3 flex gap-2">
              <Input
                placeholder="Add a comment..."
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
              />
              <Button type="submit" className="bg-sidoo-gradient text-primary-foreground">
                Post
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}