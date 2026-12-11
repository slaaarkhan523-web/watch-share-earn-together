import { useEffect, useState } from "react";
import { Play, Zap } from "lucide-react";
import { useApp } from "@/lib/app-context";
import { t } from "@/lib/i18n";

// Shown once per app session, never again when the feed re-renders or the user returns.
let splashShown = false;

export function SplashScreen() {
  const { language } = useApp();
  const [visible, setVisible] = useState(!splashShown);

  useEffect(() => {
    splashShown = true;
    const timer = window.setTimeout(() => setVisible(false), 1800);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center" style={{ backgroundColor: "#000000" }}>
      <div className="bg-sidoo-gradient mb-5 flex h-24 w-24 items-center justify-center rounded-3xl shadow-2xl">
        <Play className="h-12 w-12 fill-primary-foreground text-primary-foreground" />
      </div>
      <h1 className="text-5xl font-extrabold tracking-tight text-foreground">Sidoo</h1>
      <p className="mt-2 text-sm text-muted-foreground">Short Videos • Real AdMob Revenue Sharing</p>
      <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-sidoo-green/40 bg-sidoo-green/15 px-4 py-2 text-xs font-bold tracking-wide text-sidoo-green">
        <Zap className="h-4 w-4" />
        <span>{t(language, "withdrawBanner")}</span>
      </div>
      <button
        type="button"
        onClick={() => setVisible(false)}
        className="mt-8 text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
      >
        Skip
      </button>
    </div>
  );
}