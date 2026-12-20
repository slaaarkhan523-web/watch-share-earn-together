import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crown, Loader2, Pencil, ShieldCheck, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { AvatarPhoto } from "@/components/AvatarPhoto";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { adminRecordAction, listTeam, saveSubAdmin } from "@/lib/admin.functions";

type Perms = { manage_users: boolean; manage_videos: boolean; manage_withdraws: boolean };
const LABELS: [keyof Perms, string][] = [["manage_users", "Manage Users"], ["manage_videos", "Manage Videos"], ["manage_withdraws", "Approve Withdrawals (needs Main Admin)"]];
const empty: Perms = { manage_users: false, manage_videos: false, manage_withdraws: false };

export function SidooTeam({ mainAdmin }: { mainAdmin: boolean }) {
  const client = useQueryClient();
  const listFn = useServerFn(listTeam);
  const saveFn = useServerFn(saveSubAdmin);
  const actionFn = useServerFn(adminRecordAction);
  const query = useQuery({ queryKey: ["admin", "team"], queryFn: () => listFn() });
  const [form, setForm] = useState<{ email: string; perms: Perms; editing: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<unknown>, msg: string) {
    setBusy(true);
    try { await task(); toast.success(msg); setForm(null); await client.invalidateQueries({ queryKey: ["admin", "team"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Update failed"); }
    finally { setBusy(false); }
  }

  if (query.isPending) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-primary" /></div>;
  if (query.isError) return <div className="py-16 text-center text-sm text-muted-foreground">Could not load the team. <Button variant="link" onClick={() => void query.refetch()}>Retry</Button></div>;
  const { mainAdmin: owner, subadmins } = query.data;

  return <div className="space-y-8">
    <p className="font-display text-sm font-bold uppercase tracking-[0.3em] text-amber-400">Sidoo Team</p>
    <section className="relative overflow-hidden rounded-xl border-2 border-amber-400/70 bg-gradient-to-br from-amber-300/25 via-amber-500/10 to-transparent p-6 shadow-[0_0_40px_-12px_rgba(251,191,36,0.6)]">
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 sm:flex">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-600 text-amber-950 shadow-lg"><Crown size={30} /></div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h2 className="truncate text-xl font-bold">{owner.name}</h2><span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-950">👑 Main Admin</span>{owner.self && <span className="rounded-full border border-amber-400 px-2 py-0.5 text-[10px] font-bold text-amber-300">You</span>}</div>
          <p className="truncate text-sm text-muted-foreground">{owner.email}</p>
          <p className="mt-1 text-sm font-medium text-amber-300">Role: Main Admin - Full Control</p>
        </div>
      </div>
    </section>

    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3"><h3 className="flex items-center gap-2 text-lg font-semibold"><Users size={18} />Sub-Admins</h3>{mainAdmin && <Button size="sm" onClick={() => setForm({ email: "", perms: { ...empty }, editing: false })}><UserPlus size={15} />Add Sub-Admin</Button>}</div>

    {subadmins.length === 0 ? <p className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground">No Sub-Admin Yet</p> :
      <div className="grid gap-4 md:grid-cols-2">{subadmins.map(s => <article key={s.user_id} className="rounded-lg border border-border bg-card p-5">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
          {s.avatar_url ? <AvatarPhoto url={s.avatar_url} alt="" className="h-12 w-12 rounded-full object-cover" /> : <div className="flex h-12 w-12 items-center justify-center rounded-full bg-secondary font-semibold text-primary">{s.name.slice(0, 2).toUpperCase()}</div>}
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="truncate font-semibold">{s.name}</p><span className="flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-bold uppercase text-primary"><ShieldCheck size={11} />Sub-Admin</span>{s.self && <span className="rounded-full border border-border px-2 py-0.5 text-[10px] font-bold">You</span>}</div><p className="truncate text-xs text-muted-foreground">{s.email}</p></div>
        </div>
        {s.permissions && <div className="mt-4 flex flex-wrap gap-2">{LABELS.filter(([k]) => s.permissions?.[k]).map(([k, l]) => <span key={k} className="rounded-md bg-secondary px-2 py-1 text-xs">{l}</span>)}</div>}
        {mainAdmin && <div className="mt-4 flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={() => setForm({ email: s.email, perms: { ...empty, ...s.permissions }, editing: true })}><Pencil size={14} />Edit Permissions</Button><Button size="sm" className="bg-red-600 text-white hover:bg-red-700" disabled={busy} onClick={() => { if (window.confirm(`Remove ${s.name} as Sub-Admin?`)) void run(() => actionFn({ data: { action: "remove-subadmin", id: s.user_id } }), "Sub-Admin removed"); }}><Trash2 size={14} />Remove Sub-Admin</Button></div>}
      </article>)}</div>}

    {form && mainAdmin && <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-5"><section role="dialog" aria-modal="true" aria-labelledby="sub-title" className="w-full max-w-sm space-y-4 rounded-lg border border-border bg-card p-6">
      <h2 id="sub-title" className="text-xl font-semibold">{form.editing ? "Edit Permissions" : "Add Sub-Admin"}</h2>
      <label className="block space-y-2 text-sm"><span>User email</span><Input type="email" value={form.email} disabled={form.editing} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="name@example.com" /></label>
      {LABELS.map(([k, l]) => <label key={k} className="flex items-center justify-between gap-3 text-sm"><span>{l}</span><Switch checked={form.perms[k]} onCheckedChange={v => setForm({ ...form, perms: { ...form.perms, [k]: v } })} /></label>)}
      <div className="flex justify-end gap-3 pt-2"><Button variant="outline" disabled={busy} onClick={() => setForm(null)}>Cancel</Button><Button disabled={busy} onClick={() => void run(() => saveFn({ data: { email: form.email, ...form.perms } }), "Sub-Admin saved")}>{busy ? <Loader2 className="animate-spin" size={16} /> : "Save"}</Button></div>
    </section></div>}
  </div>;
}
