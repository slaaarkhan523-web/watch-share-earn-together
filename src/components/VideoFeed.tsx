import { useEffect, useRef, useState } from "react";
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
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { recordVideoView } from "@/lib/monetization.functions";
import { useApp } from "@/lib/app-context";
import { APP_NAME } from "@/lib/brand";
import { AdMobBanner, AdMobInterstitialModal } from "@/components/AdMobComponents";
import { canShowAd, shouldShowInterstitial } from "@/lib/ad-rules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const VIEWER_KEY_STORAGE = "sidoo:viewer-key";

/** Stable per-browser key so the server can count a view once per video per day. */
function viewerKey() {
  try {
    const existing = window.localStorage.getItem(VIEWER_KEY_STORAGE);
    if (existing && existing.length >= 8) return existing;
    const created = typeof crypto !== "undefined" && "randomUUID" in crypto
      ? `vk-${crypto.randomUUID()}`
      : `vk-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    window.localStorage.setItem(VIEWER_KEY_STORAGE, created);
    return created;
  } catch {
    return `vk-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  }
}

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
  is_sample?: boolean;
}


export function VideoFeed() {
  const {
    user,
    profile,
    appSettings,
    isVip,
    setAuthModalOpen,
    awardWatchVideo,
    awardLikeVideo,
    awardCommentVideo,
    awardShareVideo,
  } = useApp();

  const [videos, setVideos] = useState<FeedVideo[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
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
  const [feedLoading, setFeedLoading] = useState(true);
  useEffect(() => {
    feedRef.current?.querySelectorAll('video').forEach((video, index) => {
      if (index === activeIndex) void video.play().catch(() => {});
      else video.pause();
    });
  }, [activeIndex, videos]);

  useEffect(() => {
    const loadFeed = async () => {
      const { data } = await supabase
        .from("videos")
        .select("id, user_id, title, description, hashtags, category, music_name, video_url, storage_path, views_count, likes_count, comments_count, shares_count, saves_count")
        .eq("is_removed", false)
        .order("created_at", { ascending: false })
        .limit(30);

      if (data && data.length > 0) {
        const authorIds = Array.from(new Set(data.map((v) => v.user_id)));
        const { data: authors } = await supabase
          .from("profiles_public")
          .select("id, display_name, username, is_verified")
          .in("id", authorIds);
        const authorById = new Map((authors ?? []).map((a) => [a.id, a] as const));

        const resolved: FeedVideo[] = await Promise.all(
          data.map(async (v) => {
            let finalUrl = v.video_url;
            if (v.storage_path) {
              const { data: signed } = await supabase.storage
                .from("videos")
                .createSignedUrl(v.storage_path, 3600);
              if (signed?.signedUrl) finalUrl = signed.signedUrl;
            }
            const p = authorById.get(v.user_id) ?? null;
            return {
              id: v.id,
              user_id: v.user_id,
              title: v.title,
              description: v.description,
              hashtags: v.hashtags,
              category: v.category,
              music_name: v.music_name,
              video_url: finalUrl,
              views_count: v.views_count,
              likes_count: v.likes_count,
              comments_count: v.comments_count,
              shares_count: v.shares_count,
              saves_count: v.saves_count,
              creator_name: p?.display_name || "Sidoo Creator",
              creator_username: p?.username || "creator",
              creator_verified: Boolean(p?.is_verified),
            };
          }),
        );
        setVideos(resolved);
      }
    };
    void loadFeed().finally(() => setFeedLoading(false));
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex) {
      setActiveIndex(idx);
      scrollCountRef.current += 1;
      if (canShowAd(appSettings, isVip, "interstitial") && shouldShowInterstitial(scrollCountRef.current, appSettings?.video_ad_interval ?? 3)) {
        setInterstitialOpen(true);
      }
    }
  };

  const recordView = useServerFn(recordVideoView);

  const handleWatchComplete = async (video: FeedVideo) => {
    if (completedIds.current.has(video.id)) return;
    completedIds.current.add(video.id);
    if (!user) return;
    await awardWatchVideo();
    if (!video.is_sample) {
      // Views are counted by the server (deduplicated per viewer and day); the
      // browser can no longer write the counter directly.
      const result = await recordView({ data: { videoId: video.id, viewerKey: viewerKey() } }).catch(() => null);
      if (result?.counted) {
        setVideos(prev => prev.map(item => (item.id === video.id ? { ...item, views_count: item.views_count + 1 } : item)));
      }
    }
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
    if (!already) {
      if (!video.is_sample) {
        await supabase.from("video_likes").insert({ video_id: video.id, user_id: user.id });
      }
      await awardLikeVideo();
    }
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
    if (!already && !video.is_sample) {
      await supabase.from("video_saves").insert({ video_id: video.id, user_id: user.id });
    }
    toast.success(already ? "Removed from saved" : "Video saved!");
  };

  const handleShare = async (video: FeedVideo) => {
    const url = `${window.location.origin}/?v=${video.id}`;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url).catch(() => {});
    }
    if (user) {
      await awardShareVideo();
    } else {
      toast.success("Video link copied!");
    }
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
    if (!already && !video.is_sample) {
      await supabase.from("follows").insert({ follower_id: user.id, following_id: video.user_id });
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
        { id: "c1", username: "ali_pk", content: "Amazing video! Earned +5 coins watching." },
        { id: "c2", username: "sara_yt", content: "10 min fast withdraw works great!" },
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
    await awardCommentVideo();
  };

  const feedItems = videos.map(video => ({ kind: "video" as const, video }));

  return (
    <div className="relative h-[calc(100dvh-4rem)] w-full overflow-hidden bg-background">
      {/* Top Floating Bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 mx-auto flex max-w-lg items-center justify-between px-4 pt-3">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full bg-background/70 px-3 py-1.5 text-xs font-bold backdrop-blur-md">
          <Coins className="h-4 w-4 text-sidoo-gold" />
          <span>{profile?.coins_balance ?? 0}</span>
        </div>
        <span className="rounded-full bg-background/70 px-3 py-1 text-xs font-bold tracking-wide text-foreground backdrop-blur-md">
          {APP_NAME} • For You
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

      {/* Vertical Snap Scroll Feed */}
      <div ref={feedRef} onScroll={handleScroll} className="snap-feed h-full w-full overflow-y-scroll">
        {videos.length === 0 && <div className="flex h-full flex-col items-center justify-center px-6 text-center"><h1 className="font-display text-5xl font-bold text-foreground">{APP_NAME}</h1><p className="mt-4 text-sm text-muted-foreground">{feedLoading ? "Loading videos…" : "No videos yet"}</p>{!feedLoading && <Button asChild className="mt-5"><Link to="/upload">Upload a video</Link></Button>}</div>}
        {feedItems.map((item, idx) => {
          const { video } = item;
          const liked = likedIds.has(video.id);
          const saved = savedIds.has(video.id);
          const followed = followedIds.has(video.user_id);

          return (
            <div key={video.id} className="snap-feed-item relative flex h-full w-full items-center justify-center bg-background">
              <video
                src={video.video_url}
                className="h-full w-full object-cover"
                autoPlay={idx === activeIndex}
                preload="metadata"
                muted={muted}
                playsInline
                onEnded={() => void handleWatchComplete(video)}
                onTimeUpdate={(e) => {
                  const v = e.currentTarget;
                  if (v.duration > 0 && v.currentTime >= v.duration - 0.2) {
                    void handleWatchComplete(video);
                  }
                }}
              />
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
                  <span className="text-[11px] font-semibold">{video.likes_count + (liked ? 1 : 0)}</span>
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
                  <span className="text-[11px] font-semibold">{video.saves_count + (saved ? 1 : 0)}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleShare(video)}
                  className="flex flex-col items-center gap-1"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-background/60 backdrop-blur-md">
                    <Share2 className="h-6 w-6 text-foreground" />
                  </span>
                  <span className="text-[11px] font-semibold">+10</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleReport(video)}
                  className="flex flex-col items-center gap-1 text-muted-foreground hover:text-destructive"
                  aria-label="Report video"
                >
                  <Flag className="h-5 w-5" />
                </button>
              </div>

              {/* Bottom Left Creator & Caption */}
              <div className="absolute bottom-20 left-4 right-20 z-20 space-y-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-bold text-foreground">@{video.creator_username}</span>
                  {video.creator_verified && <BadgeCheck className="h-4 w-4 text-sidoo-cyan" />}
                </div>
                <p className="text-sm font-semibold text-foreground">{video.title}</p>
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
              <h3 className="text-sm font-bold text-foreground">Comments (+3 Coins each, max 10/day)</h3>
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