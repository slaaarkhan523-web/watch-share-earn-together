import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Flame } from "lucide-react";
import { useApp } from "@/lib/app-context";
import { boostActive, boostTimeLeft } from "@/lib/boost-time";
import { fetchMyBoosts } from "@/lib/boost-status";

export function useMyBoosts() {
  const { user } = useApp(); const userId = user?.id;
  return useQuery({ queryKey: ["boosts", userId], queryFn: () => fetchMyBoosts(userId ?? ""), enabled: Boolean(userId), refetchInterval: 15000 });
}
export function BoostBadge({ expiresAt, kind }: { expiresAt: string | null; kind: "profile" | "post" }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  if (now === null || !boostActive(expiresAt, null, now) || !expiresAt) return null;
  return <div className={`inline-flex flex-wrap items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-bold ${kind === "profile" ? "bg-sidoo-green/20 text-sidoo-green" : "bg-boost-post/20 text-boost-post"}`}><Flame className="h-3.5 w-3.5" /><span>Boosted</span><span>Boost Active - {boostTimeLeft(expiresAt, now)}</span></div>;
}
