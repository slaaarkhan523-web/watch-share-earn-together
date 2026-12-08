import { LockKeyhole } from "lucide-react";
import { useApp } from "@/lib/app-context";

export function EarningStatusBanner({ className = "" }: { className?: string }) {
  const { appSettings, profile } = useApp();
  const globallyOff = appSettings?.earning_enabled === false;
  const userOff = Boolean(profile?.earning_disabled);
  if (!globallyOff && !userOff) return null;
  const text = globallyOff ? appSettings?.earning_banner_text || "Earning Coming Soon" : "Earning Paused - Coming Soon";
  return (
    <div role="status" className={`flex items-center justify-center gap-2 rounded-xl border border-sidoo-gold/40 bg-sidoo-gold/15 px-4 py-3 text-center text-sm font-bold text-sidoo-gold ${className}`}>
      <LockKeyhole className="h-4 w-4 shrink-0" />
      <span>{text}</span>
    </div>
  );
}
