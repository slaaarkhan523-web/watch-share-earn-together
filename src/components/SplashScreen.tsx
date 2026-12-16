import { useEffect, useState } from "react";
import sidooLogo from "@/assets/sidoo-logo.png.asset.json";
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
      <img src={sidooLogo.url} alt="Sidoo" width={256} height={256} className="h-64 w-64 object-contain" />
      <p className="mt-2 text-sm text-muted-foreground">{t(language, "tagline")}</p>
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