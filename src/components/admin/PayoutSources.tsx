import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Landmark, Loader2, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getPayoutSources, savePayoutSource } from "@/lib/payout.functions";
import { PAYOUT_SOURCES, type PayoutKind } from "@/lib/admin-rules";

type Form = { bank_name: string; account_title: string; account_number: string; merchant_id: string; api_key: string; balance_pkr: string };

export function PayoutSources() {
  const client = useQueryClient();
  const listFn = useServerFn(getPayoutSources);
  const saveFn = useServerFn(savePayoutSource);
  const query = useQuery({ queryKey: ["admin", "payout-sources"], queryFn: () => listFn() });
  const [kind, setKind] = useState<PayoutKind>("bank");
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const sources = query.data?.sources ?? [];
  const selected = sources.find(s => s.is_selected);
  useEffect(() => { if (selected) setKind(selected.kind); }, [selected?.kind]);
  const current = sources.find(s => s.kind === kind);
  useEffect(() => { if (current) setForm({ bank_name: current.bank_name, account_title: current.account_title, account_number: current.account_number, merchant_id: current.merchant_id, api_key: "", balance_pkr: String(current.balance_pkr) }); }, [current?.kind, current?.updated_at]);

  if (query.isPending) return <div className="mb-6 flex justify-center py-6"><Loader2 className="animate-spin text-primary" /></div>;
  if (query.isError || !form || !current) return null;
  const canEdit = query.data.canEdit;
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });
  const fields: [keyof Form, string][] = kind === "bank" ? [["bank_name", "Bank Name"], ["account_title", "Account Title"], ["account_number", "Account Number / IBAN"]] : [["account_number", `${kind === "easypaisa" ? "Easypaisa" : "JazzCash"} Business Number`], ["merchant_id", "Merchant ID"]];

  async function save() {
    if (!form) return;
    setBusy(true);
    try { await saveFn({ data: { kind, select: true, bank_name: form.bank_name, account_title: form.account_title, account_number: form.account_number, merchant_id: form.merchant_id, api_key: form.api_key || undefined, balance_pkr: Number(form.balance_pkr) || 0 } }); toast.success("Payout source saved"); await client.invalidateQueries({ queryKey: ["admin", "payout-sources"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not save"); }
    finally { setBusy(false); }
  }

  return <section className="mb-8 rounded-lg border border-border bg-card p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-lg font-semibold"><Landmark size={18} />Withdraw Payout Source</h2>{selected && <span className="flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary"><Wallet size={13} />Balance: Rs. {selected.balance_pkr.toLocaleString()}</span>}</div>
    <p className="mt-1 text-xs text-muted-foreground">Only the selected source is used for all withdraw payouts.{!canEdit && " Only the Main Admin can change it."}</p>
    <div className="mt-4 grid gap-2 sm:grid-cols-3">{(Object.keys(PAYOUT_SOURCES) as PayoutKind[]).map(k => { const s = sources.find(x => x.kind === k); return <label key={k} className={`flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm ${kind === k ? "border-primary bg-primary/10" : "border-border"}`}><input type="radio" name="payout-source" checked={kind === k} disabled={!canEdit} onChange={() => setKind(k)} />{PAYOUT_SOURCES[k]}{s?.is_selected && <span className="ml-auto text-[10px] font-bold uppercase text-primary">Active</span>}</label>; })}</div>
    {canEdit && <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {fields.map(([k, l]) => <label key={k} className="space-y-1 text-sm"><span>{l}</span><Input value={form[k]} onChange={set(k)} /></label>)}
      <label className="space-y-1 text-sm"><span>API Key {current.api_key_set && <span className="text-xs text-muted-foreground">(saved — leave empty to keep)</span>}</span><Input type="password" autoComplete="off" value={form.api_key} onChange={set("api_key")} /></label>
      <label className="space-y-1 text-sm"><span>Balance (Rs., entered manually)</span><Input type="number" min={0} value={form.balance_pkr} onChange={set("balance_pkr")} /></label>
      <div className="sm:col-span-2"><Button disabled={busy} onClick={() => void save()}>{busy ? <Loader2 className="animate-spin" size={16} /> : "Save & use this source"}</Button></div>
    </div>}
  </section>;
}
