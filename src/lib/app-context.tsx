import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  VIEWER_RULES,
  calculateWatchReward,
  getCheckinReward,
} from "@/lib/earning-rules";
import type { Language } from "@/lib/i18n";

export type Profile = Tables<"profiles">;
export type AppSettings = Tables<"app_settings">;

interface AppContextValue {
  user: User | null;
  profile: Profile | null;
  isAdmin: boolean;
  isVip: boolean;
  loading: boolean;
  appSettings: AppSettings | null;
  language: Language;
  setLanguage: (lang: Language) => Promise<void>;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  refreshProfile: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  signOut: () => Promise<void>;
  awardWatchVideo: () => Promise<number>;
  awardLikeVideo: () => Promise<number>;
  awardCommentVideo: () => Promise<number>;
  awardShareVideo: () => Promise<number>;
  awardRewardedAd: () => Promise<number>;
  claimDailyCheckin: () => Promise<{ ok: boolean; coins: number; message: string }>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isVip, setIsVip] = useState(false);
  const [loading, setLoading] = useState(true);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [language, setLanguageState] = useState<Language>("en");
  const [authModalOpen, setAuthModalOpen] = useState(false);

  // Guest sign-in controls point at "?auth=login" so they still work when they are tapped before
  // React has hydrated. Opening the modal from that parameter also makes sign-in links shareable.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (!params.get("auth")) return;
    setAuthModalOpen(true);
    params.delete("auth");
    const query = params.toString();
    window.history.replaceState(
      {},
      "",
      `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`,
    );
  }, []);

  const refreshSettings = useCallback(async () => {
    const { data } = await supabase.from("app_settings").select("*").eq("id", 1).maybeSingle();
    if (data) setAppSettings(data);
  }, []);

  const loadUserProfile = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      setIsAdmin(false);
      setIsVip(false);
      return;
    }
    const [{ data: prof }, { data: roles }, { data: vip }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", u.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", u.id),
      supabase.from("vip_memberships").select("active").eq("user_id", u.id).maybeSingle(),
    ]);
    if (prof) {
      setProfile(prof);
      if (prof.language === "ur" || prof.language === "en") {
        setLanguageState(prof.language);
      }
    }
    setIsAdmin(Boolean(roles?.some((r) => r.role === "admin")));
    setIsVip(vip?.active === true);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) await loadUserProfile(user);
  }, [user, loadUserProfile]);

  useEffect(() => {
    void refreshSettings();
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      void loadUserProfile(u).finally(() => setLoading(false));
    });
    void supabase.auth.getUser().then(({ data }) => {
      const u = data.user ?? null;
      setUser(u);
      void loadUserProfile(u).finally(() => setLoading(false));
    });
    return () => sub.subscription.unsubscribe();
  }, [loadUserProfile, refreshSettings]);

  const setLanguage = useCallback(
    async (lang: Language) => {
      setLanguageState(lang);
      if (user) {
        await supabase.from("profiles").update({ language: lang }).eq("id", user.id);
      }
    },
    [user],
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setIsAdmin(false);
    toast.success("Signed out");
  }, []);

  const getFreshDailyCounters = (p: Profile) => {
    const today = new Date().toISOString().slice(0, 10);
    if (p.daily_reset_date !== today) {
      return {
        today,
        daily_watch_coins: 0,
        daily_videos_watched: 0,
        daily_likes_count: 0,
        daily_comments_count: 0,
      };
    }
    return {
      today,
      daily_watch_coins: p.daily_watch_coins,
      daily_videos_watched: p.daily_videos_watched,
      daily_likes_count: p.daily_likes_count,
      daily_comments_count: p.daily_comments_count,
    };
  };

  const awardWatchVideo = useCallback(async () => {
    if (!user || !profile) return 0;
    const c = getFreshDailyCounters(profile);
    const reward = calculateWatchReward(c.daily_watch_coins, c.daily_videos_watched);
    if (reward.hitCap || reward.totalCoins <= 0) {
      toast.info("Daily watch limit reached (500 Coins/day)");
      return 0;
    }
    const { error } = await supabase
      .from("profiles")
      .update({
        coins_balance: profile.coins_balance + reward.totalCoins,
        total_earned_coins: profile.total_earned_coins + reward.totalCoins,
        daily_watch_coins: c.daily_watch_coins + reward.totalCoins,
        daily_videos_watched: c.daily_videos_watched + 1,
        daily_reset_date: c.today,
      })
      .eq("id", user.id);
    if (error) return 0;

    await supabase.from("coin_transactions").insert({
      user_id: user.id,
      amount: reward.totalCoins,
      type: reward.bonusCoins > 0 ? "daily_bonus" : "watch_video",
      description:
        reward.bonusCoins > 0
          ? `Watched video (+${reward.watchCoins}) + 10-Video Daily Bonus (+${reward.bonusCoins})`
          : `Watched full video (+${reward.watchCoins} Coins)`,
    });
    await loadUserProfile(user);
    toast.success(
      reward.bonusCoins > 0
        ? `+${reward.totalCoins} Coins! (Includes 10-Video Daily Bonus)`
        : `+${reward.watchCoins} Coins for watching!`,
    );
    return reward.totalCoins;
  }, [user, profile, loadUserProfile]);

  const awardLikeVideo = useCallback(async () => {
    if (!user || !profile) return 0;
    const c = getFreshDailyCounters(profile);
    if (c.daily_likes_count >= VIEWER_RULES.dailyLikeCap) return 0;
    const coins = VIEWER_RULES.likeVideoCoins;
    await supabase
      .from("profiles")
      .update({
        coins_balance: profile.coins_balance + coins,
        total_earned_coins: profile.total_earned_coins + coins,
        daily_likes_count: c.daily_likes_count + 1,
        daily_reset_date: c.today,
      })
      .eq("id", user.id);
    await supabase.from("coin_transactions").insert({
      user_id: user.id,
      amount: coins,
      type: "like_video",
      description: `Liked a video (+${coins} Coins)`,
    });
    await loadUserProfile(user);
    toast.success(`+${coins} Coins for liking!`);
    return coins;
  }, [user, profile, loadUserProfile]);

  const awardCommentVideo = useCallback(async () => {
    if (!user || !profile) return 0;
    const c = getFreshDailyCounters(profile);
    if (c.daily_comments_count >= VIEWER_RULES.dailyCommentCap) return 0;
    const coins = VIEWER_RULES.commentVideoCoins;
    await supabase
      .from("profiles")
      .update({
        coins_balance: profile.coins_balance + coins,
        total_earned_coins: profile.total_earned_coins + coins,
        daily_comments_count: c.daily_comments_count + 1,
        daily_reset_date: c.today,
      })
      .eq("id", user.id);
    await supabase.from("coin_transactions").insert({
      user_id: user.id,
      amount: coins,
      type: "comment_video",
      description: `Commented on a video (+${coins} Coins)`,
    });
    await loadUserProfile(user);
    toast.success(`+${coins} Coins for commenting!`);
    return coins;
  }, [user, profile, loadUserProfile]);

  const awardShareVideo = useCallback(async () => {
    if (!user || !profile) return 0;
    const coins = VIEWER_RULES.shareVideoCoins;
    await supabase
      .from("profiles")
      .update({
        coins_balance: profile.coins_balance + coins,
        total_earned_coins: profile.total_earned_coins + coins,
      })
      .eq("id", user.id);
    await supabase.from("coin_transactions").insert({
      user_id: user.id,
      amount: coins,
      type: "share_video",
      description: `Shared a video (+${coins} Coins)`,
    });
    await loadUserProfile(user);
    toast.success(`+${coins} Coins for sharing!`);
    return coins;
  }, [user, profile, loadUserProfile]);

  const awardRewardedAd = useCallback(async () => {
    toast.info("AdMob rewards require a verified native ad completion.");
    return 0;
  }, []);

  const claimDailyCheckin = useCallback(async () => {
    if (!user || !profile) {
      setAuthModalOpen(true);
      return { ok: false, coins: 0, message: "Sign in to claim Daily Check-in" };
    }
    const today = new Date().toISOString().slice(0, 10);
    if (profile.last_checkin_date === today) {
      return { ok: false, coins: 0, message: "Already checked in today!" };
    }
    const nextStreak = (profile.checkin_streak % 7) + 1;
    const coins = getCheckinReward(nextStreak);
    const { error } = await supabase
      .from("profiles")
      .update({
        coins_balance: profile.coins_balance + coins,
        total_earned_coins: profile.total_earned_coins + coins,
        checkin_streak: nextStreak,
        last_checkin_date: today,
      })
      .eq("id", user.id);
    if (error) return { ok: false, coins: 0, message: error.message };
    await supabase.from("coin_transactions").insert({
      user_id: user.id,
      amount: coins,
      type: "daily_checkin",
      description: `Daily Check-in Day ${nextStreak} (+${coins} Coins)`,
    });
    await loadUserProfile(user);
    toast.success(`Day ${nextStreak} Check-in: +${coins} Coins!`);
    return { ok: true, coins, message: `Claimed +${coins} Coins!` };
  }, [user, profile, loadUserProfile]);

  return (
    <AppContext.Provider
      value={{
        user,
        profile,
        isAdmin,
        isVip,
        loading,
        appSettings,
        language,
        setLanguage,
        authModalOpen,
        setAuthModalOpen,
        refreshProfile,
        refreshSettings,
        signOut,
        awardWatchVideo,
        awardLikeVideo,
        awardCommentVideo,
        awardShareVideo,
        awardRewardedAd,
        claimDailyCheckin,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}