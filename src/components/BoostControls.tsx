import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Flame, MoreVertical, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useApp } from "@/lib/app-context";
import { BOOST_PACKAGES, boostActive, boostTimeLeft, boostPurchaseAllowed } from "@/lib/boost-rules";
import { buyBoost, cancelBoost, getMyBoosts, getPostEarnings } from "@/lib/boost.functions";

export function useMyBoosts() {
  const { user } = useApp(); const fn = useServerFn(getMyBoosts);
  return useQuery({ queryKey: ["boosts", user?.id], queryFn: () => fn(), enabled: Boolean(user), refetchInterval: 15000 });
}
export function usePostEarnings() {
  const { user } = useApp(); const fn = useServerFn(getPostEarnings);
  return useQuery({ queryKey: ["post-earnings", user?.id], queryFn: () => fn(), enabled: Boolean(user), refetchInterval: 15000 });
}
export function BoostBadge({ expiresAt, kind }: { expiresAt: string | null; kind: "profile" | "post" }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  if (now === null || !boostActive(expiresAt, null, now) || !expiresAt) return null;
  return <div className={`inline-flex flex-wrap items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-bold ${kind === "profile" ? "bg-sidoo-green/20 text-sidoo-green" : "bg-boost-post/20 text-boost-post"}`}><Flame className="h-3.5 w-3.5" /><span>Boosted</span><span>Boost Active - {boostTimeLeft(expiresAt, now)}</span></div>;
}
export function BoostButton({ kind, videoId, label }: { kind: "profile" | "post"; videoId?: string; label?: string }) {
  const { user, profile, refreshProfile, setAuthModalOpen } = useApp();
  const boosts = useMyBoosts(); const [open, setOpen] = useState(false); const [hours, setHours] = useState(1);
  const client = useQueryClient(); const buy = useServerFn(buyBoost); const cancel = useServerFn(cancelBoost);
  const active = boosts.data?.find(b => b.kind === kind && boostActive(b.expires_at, b.cancelled_at));
  const refresh = async () => { await refreshProfile(); await client.invalidateQueries({ queryKey: ["boosts"] }); };
  const purchase = useMutation({ mutationFn: buy, onSuccess: async () => { await refresh(); setOpen(false); toast.success(`${kind === "profile" ? "Profile" : "Post"} boost is active!`); }, onError: e => toast.error(e.message) });
  const cancellation = useMutation({ mutationFn: cancel, onSuccess: async () => { await refresh(); toast.success("Boost cancelled. Spent coins are not refunded."); }, onError: e => toast.error(e.message) });
  const busy = purchase.isPending || cancellation.isPending;
  return <>
    <Button variant={kind === "profile" ? "default" : "outline"} className={kind === "profile" ? "bg-sidoo-gradient mt-4 h-12 w-full text-base font-bold text-primary-foreground" : ""} size={kind === "post" ? "sm" : "default"} onClick={() => user ? setOpen(true) : setAuthModalOpen(true)}><Flame className="h-4 w-4" />{label ?? (kind === "profile" ? "Boost Profile" : "Boost This Post")}</Button>
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4 backdrop-blur-sm"><section role="dialog" aria-modal="true" aria-labelledby={`boost-title-${videoId ?? kind}`} className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-5"><div className="flex items-center justify-between"><h2 id={`boost-title-${videoId ?? kind}`} className="text-lg font-bold">{kind === "profile" ? "Boost Profile" : "Boost Post"}</h2><Button variant="ghost" size="icon" aria-label="Close boost packages" disabled={busy} onClick={() => setOpen(false)}><X className="h-4 w-4" /></Button></div><p className="text-xs text-muted-foreground">{kind === "profile" ? "Appear higher in Search and Suggested Users." : "Give your post priority in the For You feed."} More exposure does not guarantee followers or earnings.</p><p className="text-sm font-bold text-sidoo-gold">Available: {profile?.coins_balance ?? 0} Coins</p>
      {boosts.isError ? <Button variant="outline" onClick={() => void boosts.refetch()}>Retry loading boosts</Button> : active ? <div className="space-y-3"><BoostBadge expiresAt={active.expires_at} kind={kind} /><p className="text-xs text-muted-foreground">Only one {kind} boost can be active at a time. Cancel to buy another. No coin refund on cancellation.</p><Button variant="outline" disabled={busy} onClick={() => cancellation.mutate({ data: { id: active.id } })}>Cancel Active Boost</Button></div> : <><div className="grid gap-2">{BOOST_PACKAGES.map(p => <Button key={p.hours} variant={hours === p.hours ? "default" : "secondary"} aria-pressed={hours === p.hours} disabled={busy} onClick={() => setHours(p.hours)}>{p.hours} {p.hours === 1 ? "Hour" : "Hours"} Boost = {p.coins} Coins</Button>)}</div><Button className="bg-sidoo-gradient w-full text-primary-foreground" disabled={busy || boosts.isPending} onClick={() => { const check = boostPurchaseAllowed(profile?.coins_balance ?? 0, hours, kind, Boolean(active), Boolean(videoId)); if (!check.allowed) { toast.error(check.reason); return; } purchase.mutate({ data: { kind, hours, ...(videoId ? { videoId } : {}) } }); }}>{busy ? "Buying…" : "Buy Boost"}</Button></>}
    </section></div>}
  </>;
}
export function PostBoostMenu({ videoId }: { videoId: string }) {
  const [open, setOpen] = useState(false);
  return <div className="relative"><Button variant="ghost" size="icon" aria-label="Post options" onClick={() => setOpen(!open)}><MoreVertical className="h-4 w-4" /></Button>{open && <div className="absolute right-0 z-30 rounded-xl border border-border bg-card p-2 shadow-lg"><BoostButton kind="post" videoId={videoId} label="Boost Post" /></div>}</div>;
}
