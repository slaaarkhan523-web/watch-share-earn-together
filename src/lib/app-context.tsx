import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import type { Language } from "@/lib/i18n";
import { isAdminEmail } from "@/lib/admin-rules";
import { syncPushUser } from "@/lib/onesignal-native";

export type Profile = Tables<"profiles">;
export type AppSettings = Tables<"app_public_settings">;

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
  claimDailyCheckin: () => Promise<{ ok: boolean; coins: number; message: string }>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isVip, setIsVip] = useState(false);
  const [loading, setLoading] = useState(true);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [language, setLanguageState] = useState<Language>("en");
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const refreshSettings = useCallback(async () => {
    const { data } = await supabase.from("app_public_settings").select("*").eq("id", 1).maybeSingle();
    if (data) setAppSettings(data);
  }, []);

  const loadUserProfile = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      setIsAdmin(false);
      setIsVip(false);
      return;
    }
    const [{ data: prof }, { data: roles }, { data: vip }, { data: subAdmin }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", u.id).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", u.id),
      supabase.from("vip_memberships").select("active").eq("user_id", u.id).maybeSingle(),
      supabase.from("admin_permissions").select("user_id").eq("user_id", u.id).maybeSingle(),
    ]);
    if (prof) {
      setProfile(prof);
      if (prof.language === "ur" || prof.language === "en") {
        setLanguageState(prof.language);
      }
    }
    setIsAdmin((isAdminEmail(u.email) && Boolean(roles?.some((r) => r.role === "admin"))) || (Boolean(subAdmin) && !prof?.is_banned));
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
      syncPushUser(u?.id ?? null);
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

  // Only claimed streaks and provider-verified rewarded ads mint new coins.
  const claimDailyCheckin = useCallback(async () => {
    if (!user) { setAuthModalOpen(true); return { ok: false, coins: 0, message: "Sign in to claim your streak" }; }
    const { data, error } = await supabase.rpc("claim_daily_streak");
    if (error) { toast.error(error.message); return { ok: false, coins: 0, message: error.message }; }
    const result = z.object({ ok: z.boolean(), coins: z.number(), message: z.string() }).parse(data);
    await loadUserProfile(user);
    if (result.ok) toast.success(result.message); else toast.info(result.message);
    return result;
  }, [user, loadUserProfile]);

  useEffect(() => {
    const refreshEarnings = () => {
      void queryClient.invalidateQueries({ queryKey: ["earning-overview"] });
      void queryClient.invalidateQueries({ queryKey: ["post-earnings"] });
      void queryClient.invalidateQueries({ queryKey: ["own-post"] });
    };
    const channel = supabase.channel(`app-state-${user?.id ?? "public"}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "app_public_settings", filter: "id=eq.1" }, () => { void refreshSettings(); refreshEarnings(); });
    if (user) channel.on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${user.id}` }, () => { void loadUserProfile(user); refreshEarnings(); });
    channel.subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user, refreshSettings, loadUserProfile, queryClient]);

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