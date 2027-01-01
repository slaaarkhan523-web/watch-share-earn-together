import { useEffect, useState } from "react";
import sidooLogo from "@/assets/sidoo-logo.png";
import { useApp } from "@/lib/app-context";
import { t } from "@/lib/i18n";
import { SPLASH_LIMIT_MS, SPLASH_MINIMUM_MS, splashDone } from "@/lib/splash-rules";

// Shown once per app session, never again when the feed re-renders or the user returns.
let splashShown = false;

/** Logo, name and tagline only. It closes by itself: no button to tap. */
export function SplashScreen() {
  const { language, loading } = useApp();
  const [visible, setVisible] = useState(!splashShown);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    splashShown = true;
    const minimum = window.setTimeout(() => setElapsed(SPLASH_MINIMUM_MS), SPLASH_MINIMUM_MS);
    const limit = window.setTimeout(() => setElapsed(SPLASH_LIMIT_MS), SPLASH_LIMIT_MS);
    return () => { window.clearTimeout(minimum); window.clearTimeout(limit); };
  }, []);

  useEffect(() => {
    if (splashDone(elapsed, !loading)) setVisible(false);
  }, [elapsed, loading]);

  if (!visible) return null;

  return (
    <div data-testid="splash-screen" className="fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center" style={{ backgroundColor: "#000000" }}>
      <img src={sidooLogo} alt="Sidoo" width={512} height={512} fetchPriority="high" className="h-72 w-72 max-w-full object-contain" />
      <p className="mt-2 text-sm text-muted-foreground">{t(language, "tagline")}</p>
    </div>
  );
}
