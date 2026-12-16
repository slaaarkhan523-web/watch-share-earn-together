import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { X } from "lucide-react";
import { RATE_PRESETS } from "@/lib/earning-rules";
import { getPrivateEarningRates, getPrivateUserRate, savePrivateEarningRate } from "@/lib/earning-rate.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function EarningRateControl({ userId, username }: { userId?: string; username?: string }) {
  const getGlobal = useServerFn(getPrivateEarningRates); const getUser = useServerFn(getPrivateUserRate); const save = useServerFn(savePrivateEarningRate);
  const [custom, setCustom] = useState(""); const client = useQueryClient();
  const global = useQuery({ queryKey: ["admin", "private-global-rate"], queryFn: () => getGlobal() });
  const individual = useQuery({ queryKey: ["admin", "private-user-rate", userId], queryFn: () => getUser({ data: { userId: userId! } }), enabled: Boolean(userId) });
  const mutation = useMutation({ mutationFn: save, onSuccess: async () => { await client.invalidateQueries({ queryKey: ["admin"] }); toast.success("Rate saved. Applies only to future verified ad views."); }, onError: e => toast.error(e.message) });
  const setRate = (rate: number | null) => mutation.mutate({ data: { ...(userId ? { userId } : {}), rate } });
  if (global.isPending || (userId && individual.isPending)) return <p className="text-sm text-muted-foreground">Loading earning rate…</p>;
  if (global.isError || (userId && individual.isError)) return <Button variant="outline" onClick={() => { void global.refetch(); if (userId) void individual.refetch(); }}>Retry earning rates</Button>;
  const rate = userId ? individual.data?.rate ?? global.data?.creator_rate_usd : global.data?.creator_rate_usd;
  return <section className="mb-6 space-y-4 rounded-lg border border-primary/40 bg-card p-5"><h2 className="text-lg font-bold">{userId ? `PER USER RATE: @${username ?? "user"}` : "EARNING RATE CONTROL"}</h2><p className="text-xs text-muted-foreground">{userId ? individual.data?.rate === null ? "Using global rate" : "Custom user rate" : "GLOBAL RATE"} · Current: ${rate} per verified ad view</p><p className="text-xs text-muted-foreground">Admin only. The platform receives an equal share. Past earnings stay unchanged; user overrides take priority.</p><div className="flex flex-wrap gap-2">{RATE_PRESETS.map(r => <Button key={r} variant={rate === r ? "default" : "outline"} size="sm" disabled={mutation.isPending} onClick={() => setRate(r)}>${r}</Button>)}{userId && <><Button variant="outline" size="sm" disabled={mutation.isPending} onClick={() => setRate(0)}>$0 · Earning OFF</Button><Button variant="secondary" size="sm" disabled={mutation.isPending} onClick={() => setRate(null)}>Use Global Rate</Button></>}</div><form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); const value = Number(custom); if (!custom.trim() || !Number.isFinite(value) || value < 0 || value > 1) { toast.error("Enter a custom rate between $0 and $1"); return; } setRate(value); }}><Input aria-label="Custom earning rate" type="number" min="0" max="1" step="any" placeholder="Custom Amount" value={custom} onChange={e => setCustom(e.target.value)} required className="w-48" /><Button type="submit" disabled={mutation.isPending}>Save Custom Rate</Button></form></section>;
}
export function UserRateButton({ userId, username }: { userId: string; username: string }) {
  const [open, setOpen] = useState(false);
  return <><Button size="sm" variant="outline" className="ml-2" onClick={() => setOpen(true)}>Set Earning Rate</Button>{open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-5"><section role="dialog" aria-modal="true" aria-label="User earning rate" className="w-full max-w-xl"><Button variant="ghost" size="icon" aria-label="Close earning rate" className="mb-2 ml-auto flex" onClick={() => setOpen(false)}><X className="h-4 w-4" /></Button><EarningRateControl userId={userId} username={username} /></section></div>}</>;
}
