import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { explainPayoutIssue } from "@/lib/payout-help.functions";

export function PayoutHelper() {
  const fn = useServerFn(explainPayoutIssue);
  const [msg, setMsg] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function ask() {
    setBusy(true); setError(""); setAnswer("");
    try { setAnswer((await fn({ data: { message: msg } })).text); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not explain this"); }
    finally { setBusy(false); }
  }
  return <section className="mb-8 rounded-lg border border-border bg-card p-5">
    <h2 className="flex items-center gap-2 text-lg font-semibold"><Sparkles size={18} />Payout Error Helper</h2>
    <p className="mt-1 text-xs text-muted-foreground">Paste a payout error or status message. Never paste API keys, PINs or passwords. This only explains — it never sends money.</p>
    <textarea aria-label="Payout error or status" value={msg} onChange={e => setMsg(e.target.value)} maxLength={2000} rows={3} className="mt-3 w-full rounded-md border border-input bg-background p-3 text-sm" placeholder="e.g. Error 4012: Insufficient merchant wallet balance" />
    <Button className="mt-2" disabled={busy || msg.trim().length < 3} onClick={() => void ask()}>{busy ? <Loader2 className="animate-spin" size={16} /> : "Explain"}</Button>
    {error && <p role="alert" className="mt-3 text-sm text-red-500">{error}</p>}
    {answer && <div className="mt-4 whitespace-pre-wrap rounded-md bg-secondary/60 p-4 text-sm">{answer}</div>}
  </section>;
}
