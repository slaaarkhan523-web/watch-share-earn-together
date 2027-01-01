import { useState, type FormEvent, type ReactNode } from "react";
import { Navigate, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crown, Activity, ArrowDownLeft, Bell, Send, ArrowRight, Ban, Check, CheckCircle2, ChevronLeft, ChevronRight, CircleDollarSign, Film, Flag, LayoutDashboard, Loader2, LockKeyhole, LogOut, Menu, Plus, Search, Settings2, Shield, ShieldCheck, Trash2, Users, X, Zap } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EarningRateControl, UserRateButton } from "@/components/admin/EarningRateControl";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getPostLimits, savePostLimits, adminRecordAction, getAdminAccess, getAdminDashboard, getRemoteConfig, listAdminRecords, saveRemoteConfig, getEarningControls, saveEarningControls, setUserEarning, reviewWithdrawal } from "@/lib/admin.functions";
import { PayoutHelper } from "@/components/admin/PayoutHelper";
import { PayoutSources } from "@/components/admin/PayoutSources";
import { SidooTeam } from "@/components/admin/SidooTeam";
import { canManage, isAnyAdmin, type AdminAccess, type RemoteConfig } from "@/lib/admin-rules";

type Section = "dashboard" | "users" | "videos" | "withdraws" | "reports" | "settings" | "boosts" | "notifications" | "team";
const sections = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard },
  { id: "users", label: "Users", icon: Users },
  { id: "videos", label: "Videos", icon: Film },
  { id: "withdraws", label: "Withdrawals", icon: ArrowDownLeft },
  { id: "reports", label: "Reported videos", icon: Flag },
  { id: "settings", label: "Earning rates & config", icon: Settings2 },
  { id: "boosts", label: "Boost management", icon: Zap },
  { id: "notifications", label: "Send Notification", icon: Bell },
  { id: "team", label: "Sidoo Team", icon: Crown },
] as const;

function Brand() {
  return <div className="flex items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Film size={23} /></div><div><span className="font-display text-2xl font-bold">Sidoo<span className="text-primary">.</span></span><p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Admin console</p></div></div>;
}

export function AdminPanel() {
  const { user, loading } = useApp();
  const queryClient = useQueryClient();
  const accessFn = useServerFn(getAdminAccess);
  const [section, setSection] = useState<Section>("dashboard");
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const accessQuery = useQuery({ queryKey: ["admin", "access", user?.id], queryFn: () => accessFn(), enabled: Boolean(user), retry: false });
  const access = accessQuery.data;
  const authorized = access ? isAnyAdmin(access) : false;
  async function logout() {
    await queryClient.cancelQueries({ queryKey: ["admin"] });
    queryClient.removeQueries({ queryKey: ["admin"] });
    await supabase.auth.signOut(); setSection("dashboard"); await navigate({ to: "/admin/login" });
  }

  if (loading || (user && accessQuery.isPending)) return <div className="admin-theme flex min-h-screen items-center justify-center bg-background text-foreground"><Loader2 className="animate-spin text-primary" /></div>;

  if (!user) return <Navigate to="/admin/login" />;
  if (!access || !authorized) return <div className="admin-theme flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center text-foreground"><LockKeyhole className="text-primary" size={36} /><h1 className="font-display text-4xl font-bold">Access Denied</h1><p className="max-w-sm text-sm text-muted-foreground">This account is not allowed to open the admin panel.</p><Button variant="outline" onClick={() => void navigate({ to: "/" })}>Back to Sidoo</Button></div>;

  const available = sections.filter(item => item.id === "team" || (item.id === "dashboard" ? access.mainAdmin : canManage(access, (item.id === "boosts" || item.id === "notifications") ? "settings" : item.id === "reports" ? "videos" : item.id)));
  const active = available.find(item => item.id === section) ?? available[0];
  const current = active?.id ?? "dashboard";
  return <div className="admin-theme min-h-screen bg-background text-foreground">
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-background px-5 py-7 transition-transform lg:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="flex items-center justify-between"><Brand /><Button size="icon" variant="ghost" aria-label="Close navigation" className="lg:hidden" onClick={() => setMenuOpen(false)}><X size={18} /></Button></div>
      <p className="mb-3 mt-12 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Workspace</p>
      <nav className="space-y-1">{available.map(item => <Button key={item.id} variant="ghost" onClick={() => { setSection(item.id); setMenuOpen(false); }} className={`h-11 w-full justify-start gap-3 px-3 ${current === item.id ? "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary" : "text-muted-foreground"}`}><item.icon size={18} />{item.label}{current === item.id && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />}</Button>)}</nav>
      <div className="mt-auto border-t border-border pt-6"><div className="mb-4 flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary"><Shield size={18} className="text-primary" /></div><div className="min-w-0"><p className="text-sm font-semibold">{access.mainAdmin ? "Main admin" : "Sub-admin"}</p><p className="truncate text-xs text-muted-foreground">{user?.email}</p></div></div><Button variant="ghost" className="w-full justify-start gap-3 text-muted-foreground" onClick={() => void logout()}><LogOut size={17} />Admin Logout</Button></div>
    </aside>
    {menuOpen && <div className="fixed inset-0 z-30 bg-background/80 lg:hidden" onClick={() => setMenuOpen(false)} />}
    <div className="lg:pl-64"><header className="flex h-20 items-center justify-between gap-4 border-b border-border px-5 md:px-10"><div className="flex items-center gap-3"><Button size="icon" variant="ghost" className="lg:hidden" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={20} /></Button><span className="text-sm text-muted-foreground">Admin console <span className="mx-3 text-border">/</span><span className="text-foreground">{active?.label}</span></span></div><span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Live</span></header>
      <main className="mx-auto max-w-7xl px-5 py-8 md:px-10 md:py-10"><div className="mb-8"><p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-primary">Sidoo control center</p><h1 className="text-3xl font-semibold">{current === "dashboard" ? "Dashboard" : active?.label}</h1></div>
        {current === "dashboard" ? <Dashboard access={access} navigate={setSection} /> : current === "settings" ? <RemoteSettings /> : current === "boosts" ? <Boosts /> : current === "notifications" ? <SendNotifications /> : current === "team" ? <SidooTeam mainAdmin={access.mainAdmin} /> : <Records section={current} mainAdmin={access.mainAdmin} />}
      </main><footer className="mx-5 flex flex-wrap justify-between gap-3 border-t border-border py-6 text-[11px] text-muted-foreground md:mx-10"><span>Sidoo Admin Console</span><span>{access.mainAdmin ? "Full administrator access" : "Restricted administrator access"}</span></footer>
    </div>
  </div>;
}

function Dashboard({ access, navigate }: { access: AdminAccess; navigate: (section: Section) => void }) {
  const fn = useServerFn(getAdminDashboard);
  const query = useQuery({ queryKey: ["admin", "dashboard"], queryFn: () => fn() });
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState retry={() => void query.refetch()} />;
  const metrics = [{ label: "Total users", value: query.data.users.toLocaleString(), icon: Users }, { label: "Total videos", value: query.data.videos.toLocaleString(), icon: Film }, { label: "Total earnings", value: `$${query.data.earnings.toFixed(2)}`, icon: CircleDollarSign }, { label: "Total withdrawals", value: query.data.withdraws.toLocaleString(), icon: ArrowDownLeft }];
  const revenue = query.data.revenue;
  return <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map((metric, index) => <div key={metric.label} className="rounded-lg border border-border bg-card p-5"><div className="flex items-center justify-between"><p className="text-xs text-muted-foreground">{metric.label}</p><metric.icon size={17} className="text-primary" /></div><p className="mt-6 font-display text-3xl font-semibold">{metric.value}</p><p className="mt-3 text-[10px] uppercase tracking-widest text-muted-foreground">{index === 2 ? "Recorded AdMob revenue · USD" : "All time"}</p></div>)}</div>
    <section className="mt-6 rounded-lg border border-primary/50 bg-card p-6"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">Total Platform Revenue</h2><span className="flex items-center gap-1 text-[10px] uppercase tracking-widest text-muted-foreground"><LockKeyhole size={12} />Admin only</span></div><div className="mt-5 grid gap-4 sm:grid-cols-4">{[["Platform share", revenue.platform_usd], ["Creator share", revenue.creator_usd], ["Total ad revenue", revenue.total_usd]].map(([label, value]) => <div key={label as string}><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 font-display text-2xl font-semibold">${(value as number).toFixed(4)}</p></div>)}<div><p className="text-xs text-muted-foreground">Verified ad views</p><p className="mt-2 font-display text-2xl font-semibold">{revenue.ad_views.toLocaleString()}</p></div></div></section>
    <div className="mt-10 flex items-center justify-between border-b border-border pb-4"><h2 className="text-lg font-semibold">Management</h2><Activity size={18} className="text-muted-foreground" /></div><div className="grid gap-x-8 md:grid-cols-2">{sections.filter(item => item.id !== "dashboard" && item.id !== "team" && canManage(access, item.id === "reports" ? "videos" : (item.id === "boosts" || item.id === "notifications") ? "settings" : item.id)).map(item => <Button key={item.id} variant="ghost" className="h-20 justify-start gap-4 rounded-none border-b border-border px-0 hover:bg-transparent hover:text-primary" onClick={() => navigate(item.id)}><item.icon className="text-primary" size={21} /><span className="text-sm font-medium">{item.label}</span><ArrowRight className="ml-auto text-muted-foreground" size={17} /></Button>)}</div></>;
}

function Records({ section, mainAdmin }: { section: "users" | "videos" | "withdraws" | "reports"; mainAdmin: boolean }) {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{ action: "block" | "delete-video"; id: string } | null>(null);
  const listFn = useServerFn(listAdminRecords);
  const actionFn = useServerFn(adminRecordAction);
  const earningFn = useServerFn(setUserEarning);
  const reviewFn = useServerFn(reviewWithdrawal);
  async function run(task: () => Promise<unknown>, success = "Updated successfully") {
    setBusy(true);
    try { await task(); toast.success(success); await client.invalidateQueries({ queryKey: ["admin"] }); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Update failed"); }
    finally { setBusy(false); }
  }
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["admin", section, page, term], queryFn: () => listFn({ data: { section, page, search: term } }) });
  async function action(action: "block" | "unblock" | "delete-video" | "approve-video" | "ignore-report", id: string) {
    setBusy(true);
    try { await actionFn({ data: { action, id } }); setConfirm(null); toast.success("Updated successfully"); await client.invalidateQueries({ queryKey: ["admin"] }); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Update failed"); }
    finally { setBusy(false); }
  }
  return <div key={section}>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-4"><p className="text-sm text-muted-foreground">{query.data?.count ?? "—"} {section === "reports" ? "open reports" : section === "withdraws" ? "withdraw requests" : section}</p>{section === "users" && <form className="flex w-full gap-2 sm:w-auto" onSubmit={e => { e.preventDefault(); setTerm(search); setPage(0); }}><div className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3 top-3 text-muted-foreground" /><Input aria-label="Search users" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or username" className="pl-10 sm:w-64" /></div><Button type="submit" size="icon" aria-label="Submit user search" variant="secondary"><ArrowRight size={17} /></Button></form>}</div>
    {section === "withdraws" && <PayoutSources />}{section === "withdraws" && mainAdmin && <PayoutHelper />}{query.isPending ? <Loading /> : query.isError ? <ErrorState retry={() => void query.refetch()} /> : query.data.count === 0 ? <EmptyState icon={section === "users" ? Users : section === "withdraws" ? ArrowDownLeft : section === "reports" ? Flag : Film} text={term ? "No users match your search" : `No ${section === "reports" ? "open reports" : section === "withdraws" ? "withdraw requests" : section} yet`} /> : <div className="overflow-x-auto rounded-lg border border-border"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-card text-[10px] uppercase tracking-widest text-muted-foreground"><tr>{(section === "users" ? ["User", "Balance", "Status", "Actions"] : section === "videos" ? ["Video", "Creator", "Status", "Actions"] : section === "withdraws" ? ["User Name", "Amount", "Easypaisa/JazzCash Number", "Date", "Status", "Actions"] : ["Video / reason", "Reported by", "Date", "Actions"]).map(label => <th key={label} className="px-5 py-4 font-medium">{label}</th>)}</tr></thead><tbody>
      {query.data.users?.map(user => <tr key={user.id} className="border-t border-border"><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs text-primary">{user.display_name.slice(0, 2).toUpperCase() || "U"}</div><div><p className="font-medium">{user.display_name || user.username}</p><p className="text-xs text-muted-foreground">@{user.username}</p></div></div></td><td className="px-5 py-4 text-muted-foreground">{user.coins_balance.toLocaleString()} coins</td><td className="px-5 py-4"><Status label={user.is_banned ? "Blocked" : "Active"} /></td><td className="px-5 py-4"><Button size="sm" variant="outline" disabled={busy} onClick={() => user.is_banned ? void action("unblock", user.id) : setConfirm({ action: "block", id: user.id })}>{user.is_banned ? <Check size={14} /> : <Ban size={14} />}{user.is_banned ? "Unblock" : "Block"}</Button><Button size="sm" variant="outline" className="ml-2" disabled={busy} onClick={() => void run(() => earningFn({ data: { id: user.id, disabled: !user.earning_disabled } }))}>{user.earning_disabled ? "Earning ON" : "Earning OFF"}</Button>{mainAdmin && <UserRateButton userId={user.id} username={user.username} />}{user.earning_disabled && <p className="mt-1 text-xs text-primary">Earning paused</p>}</td></tr>)}
      {query.data.videos?.map(video => <tr key={video.id} className="border-t border-border"><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="flex h-12 w-9 shrink-0 items-center justify-center overflow-hidden rounded bg-secondary">{video.thumbnail_url ? <img src={video.thumbnail_url} alt="" className="h-full w-full object-cover" /> : <Film size={16} className="text-muted-foreground" />}</div><p className="max-w-48 truncate font-medium">{video.title || "Untitled video"}</p></div></td><td className="px-5 py-4 text-muted-foreground">@{video.profiles?.username ?? "Unknown"}</td><td className="px-5 py-4"><Status label={video.is_removed ? "Removed" : video.moderation_status} /></td><td className="px-5 py-4"><div className="flex gap-2"><Button size="icon" variant="outline" title="Approve video" aria-label="Approve video" disabled={busy || (!video.is_removed && video.moderation_status === "approved")} onClick={() => void action("approve-video", video.id)}><Check size={16} /></Button><Button size="icon" variant="outline" title="Delete video" aria-label="Delete video" disabled={busy || video.is_removed} onClick={() => setConfirm({ action: "delete-video", id: video.id })}><Trash2 size={16} className="text-primary" /></Button></div></td></tr>)}
      {query.data.withdraws?.map(w => { const open = w.status === "pending" || w.status === "waiting_approval" || (mainAdmin && w.status === "pending_main_approval"); const coins = Number(w.usd_amount) <= 0 && w.coins_amount > 0; return <tr key={w.id} className="border-t border-border"><td className="px-5 py-4"><p className="font-medium">{w.account_title}</p><p className="text-xs text-muted-foreground">@{w.profiles?.username ?? "Unknown"}</p></td><td className="whitespace-nowrap px-5 py-4"><p>{Number(w.usd_amount) > 0 ? `$${Number(w.usd_amount).toFixed(2)} · ` : ""}Rs. {w.pkr_amount.toLocaleString()}</p><p className="text-xs text-muted-foreground">{coins ? `${w.coins_amount.toLocaleString()} coins` : "Cash earnings"}</p></td><td className="whitespace-nowrap px-5 py-4"><p>{w.method}</p><p className="text-xs text-muted-foreground">{w.account_number}</p></td><td className="whitespace-nowrap px-5 py-4 text-muted-foreground">{new Date(w.created_at).toLocaleDateString()}</td><td className="px-5 py-4"><Status label={w.status === "pending_main_approval" ? "Pending Main Admin Approval" : w.status} />{w.payout_source && <p className="mt-1 text-xs text-muted-foreground">{w.payout_source}{w.payout_transaction_id ? ` · TxID ${w.payout_transaction_id}` : ""}</p>}{w.rejection_reason && <p className="mt-1 text-xs text-muted-foreground">{w.rejection_reason}</p>}</td><td className="px-5 py-4">{open ? <div className="flex gap-2"><Button size="sm" className="bg-green-600 text-white hover:bg-green-700" disabled={busy} onClick={() => { const tx = mainAdmin ? window.prompt("Transaction ID from the payout source:")?.trim() : ""; if (mainAdmin && !tx) return; void run(() => reviewFn({ data: { id: w.id, decision: "approved", reason: "", transaction_id: tx ?? "" } }), mainAdmin ? "Withdrawal Approved" : "Sent for Main Admin Approval"); }}><Check size={14} />Approve</Button>{mainAdmin && <Button size="sm" className="bg-red-600 text-white hover:bg-red-700" disabled={busy} onClick={() => { if (window.confirm("Are you sure?")) void run(() => reviewFn({ data: { id: w.id, decision: "rejected", reason: "Rejected by admin" } }), coins ? "Withdrawal Rejected, Coins Returned" : "Withdrawal Rejected, Balance Returned"); }}><X size={14} />Reject</Button>}</div> : <span className="text-xs text-muted-foreground">—</span>}</td></tr>; })}
      {query.data.reports?.map(report => <tr key={report.id} className="border-t border-border"><td className="px-5 py-4"><p className="font-medium">{report.videos?.title || "Untitled video"}</p><p className="mt-1 max-w-64 break-words text-xs text-primary">{report.reason}</p></td><td className="px-5 py-4 text-muted-foreground">@{report.profiles?.username ?? "Unknown"}</td><td className="px-5 py-4 text-xs text-muted-foreground">{new Date(report.created_at).toLocaleDateString()}</td><td className="px-5 py-4"><div className="flex gap-2"><Button size="icon" variant="outline" aria-label="Delete reported video" title="Delete reported video" disabled={busy} onClick={() => setConfirm({ action: "delete-video", id: report.video_id })}><Trash2 size={16} className="text-primary" /></Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void action("ignore-report", report.id)}><X size={14} />Ignore</Button></div></td></tr>)}
    </tbody></table></div>}
    <Pagination page={page} count={query.data?.count ?? 0} change={setPage} />
    {confirm && <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-5"><section role="dialog" aria-modal="true" aria-labelledby="confirm-title" className="w-full max-w-sm rounded-lg border border-border bg-card p-6"><h2 id="confirm-title" className="text-xl font-semibold">{confirm.action === "block" ? "Block this user?" : "Delete this video?"}</h2><p className="mt-3 text-sm text-muted-foreground">{confirm.action === "block" ? "This account will be marked blocked and prevented from uploading." : "The video will be removed from the feed. Its record is kept for moderation."}</p><div className="mt-6 flex justify-end gap-3"><Button variant="outline" disabled={busy} onClick={() => setConfirm(null)}>Cancel</Button><Button disabled={busy} onClick={() => void action(confirm.action, confirm.id)}>{busy ? <Loader2 className="animate-spin" size={16} /> : "Confirm"}</Button></div></section></div>}
  </div>;
}

function RemoteSettings() {
  const fn = useServerFn(getRemoteConfig);
  const query = useQuery({ queryKey: ["admin", "settings"], queryFn: () => fn() });
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState retry={() => void query.refetch()} />;
  return <><EarningControls /><EarningRequirementsControl /><EarningRateControl /><PostLimits /><ConfigForm initial={query.data} /></>;
}

function ConfigForm({ initial }: { initial: RemoteConfig }) {
  const [config, setConfig] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const fn = useServerFn(saveRemoteConfig);
  const client = useQueryClient();
  function update<K extends keyof RemoteConfig>(key: K, value: RemoteConfig[K]) { setConfig(previous => ({ ...previous, [key]: value })); setSaved(false); }
  async function save(e: FormEvent) { e.preventDefault(); setSaving(true); try { await fn({ data: config }); await client.invalidateQueries({ queryKey: ["admin", "settings"] }); setSaved(true); toast.success("Remote configuration saved"); } catch { toast.error("Check your settings and try again"); } finally { setSaving(false); } }
  return <form onSubmit={e => void save(e)} className="max-w-4xl"><section className="grid gap-8 border-b border-border pb-8 md:grid-cols-[200px_1fr]"><div><h2 className="font-semibold">App identity</h2><p className="mt-2 text-xs text-muted-foreground">Name, logo & announcement</p></div><div className="space-y-5"><Field label="App name"><Input required maxLength={60} value={config.app_name} onChange={e => update("app_name", e.target.value)} /></Field><Field label="Logo image URL"><Input type="url" placeholder="https://…" value={config.logo_url} onChange={e => update("logo_url", e.target.value)} /></Field>{config.logo_url && <img src={config.logo_url} alt="App logo preview" className="h-14 w-14 rounded-md object-contain" />}<Field label="Announcement"><textarea aria-label="Announcement" maxLength={1000} rows={3} value={config.announcement} onChange={e => update("announcement", e.target.value)} className="w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-ring" /></Field></div></section>
    <div className="mt-7 flex items-center justify-end gap-4">{saved && <span className="flex items-center gap-2 text-xs text-primary"><CheckCircle2 size={15} />Saved</span>}<Button type="submit" disabled={saving}>{saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}Save configuration</Button></div>
  </form>;
}

function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="block space-y-2 text-xs text-muted-foreground"><span>{label}</span><div className="text-foreground">{children}</div></label>; }
function Status({ label }: { label: string }) { return <span className={`inline-flex items-center gap-1.5 text-xs capitalize ${["blocked", "removed", "rejected"].includes(label.toLowerCase()) ? "text-primary" : "text-muted-foreground"}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{label}</span>; }
function Loading() { return <div className="flex h-48 items-center justify-center"><Loader2 className="animate-spin text-primary" size={23} /></div>; }
function ErrorState({ retry }: { retry: () => void }) { return <div className="py-16 text-center"><p className="text-sm text-muted-foreground">This list could not be loaded.</p><Button variant="outline" className="mt-4" onClick={retry}>Try again</Button></div>; }
function EmptyState({ icon: Icon, text }: { icon: typeof Users; text: string }) { return <div className="flex min-h-56 flex-col items-center justify-center rounded-lg border border-dashed border-border"><Icon size={30} className="mb-4 text-muted-foreground" /><p className="text-sm text-muted-foreground">{text}</p></div>; }
function Pagination({ page, count, change }: { page: number; count: number; change: (page: number) => void }) { if (count <= 20 && page === 0) return null; return <div className="mt-5 flex items-center justify-end gap-3"><span className="text-xs text-muted-foreground">Page {page + 1} of {Math.max(1, Math.ceil(count / 20))}</span><Button size="icon" variant="outline" aria-label="Previous page" disabled={page === 0} onClick={() => change(page - 1)}><ChevronLeft size={16} /></Button><Button size="icon" variant="outline" aria-label="Next page" disabled={(page + 1) * 20 >= count} onClick={() => change(page + 1)}><ChevronRight size={16} /></Button></div>; }
function EarningControls() {
  const getFn = useServerFn(getEarningControls);
  const saveFn = useServerFn(saveEarningControls);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "earning-controls"], queryFn: () => getFn() });
  const [text, setText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState retry={() => void query.refetch()} />;
  const enabled = query.data.earning_enabled;
  const banner = text ?? query.data.earning_banner_text;
  async function save(next: { earning_enabled: boolean; earning_banner_text: string }) {
    setBusy(true);
    try { await saveFn({ data: next }); await client.invalidateQueries({ queryKey: ["admin", "earning-controls"] }); toast.success(next.earning_enabled ? "Earning is ON for the whole app" : "Earning is OFF for the whole app"); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not save"); }
    finally { setBusy(false); }
  }
  return <section className="mb-2 rounded-lg border border-primary/50 bg-card p-6">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-bold">EARNING FOR WHOLE APP: {enabled ? "ON" : "OFF"}</h2><p className="mt-1 text-sm text-muted-foreground">{enabled ? "Cash earning and withdrawals are open for unlocked users." : "Everyone sees the banner and withdrawals are closed. Coins and progress keep counting."}</p></div><Switch aria-label="Earning for whole app" className="scale-150" checked={enabled} disabled={busy} onCheckedChange={checked => void save({ earning_enabled: checked, earning_banner_text: banner })} /></div>
    <form className="mt-5 flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); void save({ earning_enabled: enabled, earning_banner_text: banner }); }}><Field label="Banner text"><Input value={banner} maxLength={120} required onChange={e => setText(e.target.value)} className="sm:w-80" /></Field><Button type="submit" variant="secondary" disabled={busy}>Save banner text</Button></form>
  </section>;
}

function Boosts() {
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const list = useServerFn(listAdminRecords);
  const act = useServerFn(adminRecordAction);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "boosts", page], queryFn: () => list({ data: { section: "boosts", page, search: "" } }) });
  async function cancel(id: string) { setBusy(true); try { await act({ data: { action: "cancel-boost", id } }); toast.success("Boost cancelled"); await client.invalidateQueries({ queryKey: ["admin", "boosts"] }); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not cancel boost"); } finally { setBusy(false); } }
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState retry={() => void query.refetch()} />;
  if (query.data.count === 0) return <EmptyState icon={Zap} text="No boosts yet" />;
  const now = Date.now();
  return <div><div className="overflow-x-auto rounded-lg border border-border"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-card text-xs text-muted-foreground"><tr><th className="px-5 py-3">User</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Package</th><th className="px-5 py-3">Ends</th><th className="px-5 py-3">Status</th><th className="px-5 py-3" /></tr></thead><tbody>
    {query.data.boosts?.map(b => { const live = !b.cancelled_at && new Date(b.expires_at).getTime() > now; return <tr key={b.id} className="border-t border-border"><td className="px-5 py-4">@{b.profiles?.username ?? "Unknown"}</td><td className="px-5 py-4">{b.kind === "profile" ? "Profile" : `Post${b.videos?.title ? ` · ${b.videos.title}` : ""}`}</td><td className="px-5 py-4">{b.hours}h · {b.coins_spent} coins</td><td className="px-5 py-4 text-xs text-muted-foreground">{new Date(b.expires_at).toLocaleString()}</td><td className="px-5 py-4"><Status label={b.cancelled_at ? "Cancelled" : live ? "Active" : "Expired"} /></td><td className="px-5 py-4 text-right">{live && <Button size="sm" variant="outline" disabled={busy} onClick={() => void cancel(b.id)}>Cancel</Button>}</td></tr>; })}
  </tbody></table></div><Pagination page={page} count={query.data.count} change={setPage} /></div>;
}

function EarningRequirementsControl() {
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["earning-requirements"], queryFn: async () => { const { data, error } = await supabase.from("earning_requirements").select("min_followers, min_likes, min_views, min_referrals").eq("id", 1).single(); if (error) throw error; return data; } });
  const [draft, setDraft] = useState<Record<string, number> | null>(null);
  const [busy, setBusy] = useState(false);
  if (query.isPending) return <Loading />;
  if (query.isError) return <ErrorState retry={() => void query.refetch()} />;
  const values = { ...query.data, ...draft };
  const fields = [["min_followers", "Min Followers Required"], ["min_likes", "Min Likes Required"], ["min_views", "Min Views Required"], ["min_referrals", "Min Referrals Required"]] as const;
  async function save(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    const { error } = await supabase.from("earning_requirements").update({ min_followers: values.min_followers, min_likes: values.min_likes, min_views: values.min_views, min_referrals: values.min_referrals, updated_at: new Date().toISOString() }).eq("id", 1);
    setBusy(false);
    if (error) { toast.error("Could not save requirements"); return; }
    setDraft(null); await client.invalidateQueries({ queryKey: ["earning-requirements"] }); toast.success("Earning requirements saved for all users");
  }
  return <section className="my-4 rounded-lg border border-border bg-card p-6"><h2 className="text-lg font-bold">Earning Requirements</h2><p className="mt-1 text-sm text-muted-foreground">Users must reach all four to unlock earning. Changes apply to everyone immediately.</p>
    <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={e => void save(e)}>{fields.map(([key, label]) => <Field key={key} label={label}><Input type="number" min={0} required value={values[key]} onChange={e => setDraft(prev => ({ ...prev, [key]: Math.max(0, Math.floor(Number(e.target.value) || 0)) }))} /></Field>)}<div className="sm:col-span-2"><Button type="submit" disabled={busy}>Save requirements</Button></div></form></section>;
}

function SendNotifications() {
  const client = useQueryClient();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const history = useQuery({ queryKey: ["admin", "broadcasts"], queryFn: async () => { const { data, error } = await supabase.from("broadcast_notifications").select("id, title, body, recipients, created_at").order("created_at", { ascending: false }).limit(50); if (error) throw error; return data; } });
  async function send(e: FormEvent) {
    e.preventDefault(); setBusy(true);
    const { data, error } = await supabase.rpc("admin_broadcast_notification", { p_title: title, p_body: body });
    setBusy(false);
    if (error) { toast.error("Could not send notification"); return; }
    toast.success(`Sent to ${data} users`); setTitle(""); setBody("");
    await client.invalidateQueries({ queryKey: ["admin", "broadcasts"] });
  }
  return <div className="space-y-6"><section className="rounded-lg border border-border bg-card p-6"><h2 className="text-lg font-bold">Send Notification to All Users</h2><p className="mt-1 text-sm text-muted-foreground">Goes to every user from Sidoo Team, in their bell and as a popup. Closed-app push requires the OneSignal connection and device setup.</p>
    <form className="mt-4 space-y-3" onSubmit={e => void send(e)}><Field label="Title"><Input value={title} maxLength={120} required onChange={e => setTitle(e.target.value)} /></Field><Field label="Message"><textarea value={body} maxLength={1000} required onChange={e => setBody(e.target.value)} rows={4} className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" /></Field><Button type="submit" disabled={busy}><Send size={15} />Send to All Users</Button></form></section>
    <section><h3 className="mb-3 text-sm font-bold">History</h3>{history.isPending ? <Loading /> : history.isError ? <ErrorState retry={() => void history.refetch()} /> : history.data.length === 0 ? <EmptyState icon={Bell} text="No notifications sent yet" /> : <div className="space-y-2">{history.data.map(h => <div key={h.id} className="rounded-lg border border-border bg-card p-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-semibold">{h.title}</p><p className="text-xs text-muted-foreground">{new Date(h.created_at).toLocaleString()} · {h.recipients} users</p></div><p className="mt-1 text-sm text-muted-foreground">{h.body}</p></div>)}</div>}</section></div>;
}

export function PostLimits() {
  const get = useServerFn(getPostLimits); const save = useServerFn(savePostLimits);
  const q = useQuery({ queryKey: ['admin','post-limits'], queryFn: () => get() });
  const [draft, setDraft] = useState<{ text_limit: number; photo_limit: number; video_limit: number } | null>(null);
  const [busy, setBusy] = useState(false);
  if (q.isPending) return <Loading />;
  if (q.isError) return <ErrorState retry={() => void q.refetch()} />;
  const values = draft ?? q.data;
  return <section className="max-w-4xl space-y-4 border-b border-border py-8"><h2 className="font-semibold">Daily post limits</h2><p className="text-xs text-muted-foreground">Resets at midnight Pakistan time. 0 closes that post type. Chat is unaffected.</p>
    {(['text','photo','video'] as const).map(kind => { const key = `${kind}_limit` as keyof typeof values; const label = `Daily ${kind[0]?.toUpperCase()}${kind.slice(1)} Post Limit`; return <Field key={kind} label={label}><Input aria-label={label} type="number" min={0} max={100000} step={1} value={values[key]} onChange={e => setDraft({ ...values, [key]: Number(e.target.value) })} /></Field>; })}
    <Button disabled={busy} onClick={() => { setBusy(true); void save({ data: values }).then(async () => { await q.refetch(); setDraft(null); toast.success('Post limits saved'); }).catch(e => toast.error(e instanceof Error ? e.message : 'Could not save limits')).finally(() => setBusy(false)); }}>Save post limits</Button>
  </section>;
}
