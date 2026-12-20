import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Language } from "@/lib/i18n";
import { initPush, syncPushUser } from "@/lib/onesignal-native";
import { NativeUpdateGate } from "@/components/NativeUpdateGate";
import { PROFILE_COLUMNS, PROFILE_LIVE, SETTINGS_COLUMNS, SETTINGS_LIVE, type SurfaceProfile, type SurfaceSettings } from "@surface/config";

export type Profile = SurfaceProfile;
export type AppSettings = SurfaceSettings;

interface AppContextValue {
  user: User | null;
  profile: Profile | null;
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
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isVip, setIsVip] = useState(false);
  const [loading, setLoading] = useState(true);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [language, setLanguageState] = useState<Language>("en");
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const refreshSettings = useCallback(async () => {
    const { data } = await supabase.from("app_public_settings").select(SETTINGS_COLUMNS).eq("id", 1).maybeSingle();
    if (data) setAppSettings(data as unknown as AppSettings);
  }, []);

  const loadUserProfile = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      setIsVip(false);
      return;
    }
    const [{ data: row }, { data: vip }] = await Promise.all([
      supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", u.id).maybeSingle(),
      supabase.from("vip_memberships").select("active").eq("user_id", u.id).maybeSingle(),
    ]);
    const prof = row as unknown as Profile | null;
    if (prof) {
      setProfile(prof);
      if (prof.language === "ur" || prof.language === "en") {
        setLanguageState(prof.language);
      }
    }
    setIsVip(vip?.active === true);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) await loadUserProfile(user);
  }, [user, loadUserProfile]);

  useEffect(() => {
    initPush();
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
    toast.success("Signed out");
  }, []);

  useEffect(() => {
    if (!SETTINGS_LIVE && !(user && PROFILE_LIVE)) return;
    const channel = supabase.channel(`app-state-${user?.id ?? "public"}-${Math.random().toString(36).slice(2)}`);
    if (SETTINGS_LIVE) channel.on("postgres_changes", { event: "UPDATE", schema: "public", table: "app_public_settings", filter: "id=eq.1" }, () => { void refreshSettings(); });
    if (user && PROFILE_LIVE) channel.on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${user.id}` }, () => { void loadUserProfile(user); });
    channel.subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user, refreshSettings, loadUserProfile]);

  useEffect(() => {
    if (PROFILE_LIVE && SETTINGS_LIVE) return;
    const reload = () => {
      if (document.visibilityState !== "visible") return;
      if (!SETTINGS_LIVE) void refreshSettings();
      if (!PROFILE_LIVE && user) void loadUserProfile(user);
    };
    document.addEventListener("visibilitychange", reload);
    return () => document.removeEventListener("visibilitychange", reload);
  }, [user, loadUserProfile, refreshSettings]);

  return (
    <AppContext.Provider
      value={{
        user,
        profile,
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
      }}
    >
      <NativeUpdateGate>{children}</NativeUpdateGate>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}