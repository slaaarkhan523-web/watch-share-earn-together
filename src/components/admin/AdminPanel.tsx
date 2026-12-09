import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Activity, ArrowDownLeft, ArrowRight, Ban, Check, CheckCircle2, ChevronLeft, ChevronRight, CircleDollarSign, Film, Flag, LayoutDashboard, Loader2, LockKeyhole, LogOut, Menu, Plus, Search, Settings2, Shield, ShieldCheck, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { APP_NAME } from "@/lib/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { adminRecordAction, createSubAdmin, getAdminAccess, getAdminDashboard, getRemoteConfig, listAdminRecords, saveRemoteConfig, getEarningControls, saveEarningControls, setUserEarning, reviewWithdrawal } from "@/lib/admin.functions";
import { MonetizationSettingsPanel } from "@/components/admin/MonetizationSettings";
import { MonetizationApplications } from "@/components/admin/MonetizationApplications";
import { canManage, uploadUsage, UPLOAD_LIMITS, type AdminAccess, type RemoteConfig } from "@/lib/admin-rules";

type Section = "dashboard" | "users" | "videos" | "withdraws" | "reports" | "settings" | "monetization" | "subadmins";
const sections = [
  { id: "dashboard", label: "Overview", icon: LayoutDashboard },
  { id: "users", label: "Users", icon: Users },
  { id: "videos", label: "Videos", icon: Film },
  { id: "withdraws", label: "Withdrawals", icon: ArrowDownLeft },
  { id: "reports", label: "Reported videos", icon: Flag },
  { id: "monetization", label: "Monetization", icon: CircleDollarSign },
  { id: "settings", label: "Remote config", icon: Settings2 },
  { id: "subadmins", label: "Sub-admins", icon: ShieldCheck },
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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [loginError, setLoginError] = useState("");
  const accessQuery = useQuery({ queryKey: ["admin", "access", user?.id], queryFn: () => accessFn(), enabled: Boolean(user), retry: false });
  const access = accessQuery.data;
  const authorized = access && (access.mainAdmin || access.users || access.videos || access.withdraws || access.monetization);

  async function login(e: FormEvent) {
    e.preventDefault(); setSigningIn(true); setLoginError("");
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) { setLoginError("Email or password is incorrect."); return; }
      setPassword(""); await queryClient.invalidateQueries({ queryKey: ["admin"] });
    } catch { setLoginError("Sign-in is unavailable. Please try again."); }
    finally { setSigningIn(false); }
  }
  async function logout() {
    await queryClient.cancelQueries({ queryKey: ["admin"] });
    queryClient.removeQueries({ queryKey: ["admin"] });
    await supabase.auth.signOut(); setSection("dashboard");
  }

  if (loading || (user && accessQuery.isPending)) return <div className="admin-theme flex min-h-screen items-center justify-center bg-background text-foreground"><Loader2 className="animate-spin text-primary" /></div>;

  if (!authorized) return <div className="admin-theme min-h-screen bg-background text-foreground">
    <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-7"><Brand /><span className="flex items-center gap-2 text-xs text-muted-foreground"><Shield size={14} /> Secure access</span></header>
    <main className="mx-auto grid max-w-6xl gap-12 px-6 py-12 md:grid-cols-2 md:items-center md:gap-20 md:py-24">
      <div><div className="mb-7 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary"><span className="h-2 w-2 rounded-full bg-primary" /> {APP_NAME} administration</div><h1 className="font-display text-5xl font-bold leading-tight md:text-6xl">Your app.<br />Your control<span className="text-primary">.</span></h1><div className="mt-9 flex gap-5 border-t border-border pt-6 text-muted-foreground"><Users size={22} /><Film size={22} /><CircleDollarSign size={22} /><ShieldCheck size={22} /></div></div>
      <section className="rounded-lg border border-border bg-card p-7 md:p-9"><LockKeyhole className="mb-6 text-primary" size={28} /><h2 className="text-2xl font-semibold">Admin sign in</h2><p className="mt-2 text-sm text-muted-foreground">Authorized accounts only.</p>
        {user && <div role="alert" className="mt-5 rounded-md border border-primary/30 bg-primary/10 p-3 text-sm">{accessQuery.isError ? "Admin access could not be checked. Try again." : "This account does not have admin access."}<Button variant="link" className="block h-auto px-0 py-2 text-primary" onClick={() => void logout()}>Use another account</Button></div>}
        <form onSubmit={e => void login(e)} className="mt-7 space-y-5"><label className="block space-y-2 text-sm"><span>Email address</span><Input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" className="h-12 bg-background" /></label><label className="block space-y-2 text-sm"><span>Password</span><Input type="password" autoComplete="current-password" minLength={6} required value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" className="h-12 bg-background" /></label>{loginError && <p role="alert" className="text-sm text-primary">{loginError}</p>}<Button type="submit" disabled={signingIn} className="h-12 w-full">{signingIn ? <Loader2 className="animate-spin" /> : <>Sign in <ArrowRight size={17} /></>}</Button></form>
        <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck size={14} /> Password-protected · Permission-controlled</p>
      </section>
    </main><footer className="mx-auto max-w-7xl border-t border-border px-6 py-6 text-xs text-muted-foreground">{APP_NAME} Admin Console</footer>
  </div>;

  const available = sections.filter(item => item.id === "dashboard" || canManage(access, item.id === "subadmins" ? "settings" : item.id === "reports" ? "videos" : item.id));
  const active = available.find(item => item.id === section) ?? available[0];
  const current = active?.id ?? "dashboard";
  return <div className="admin-theme min-h-screen bg-background text-foreground">
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-background px-5 py-7 transition-transform lg:translate-x-0 ${menuOpen ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="flex items-center justify-between"><Brand /><Button size="icon" variant="ghost" aria-label="Close navigation" className="lg:hidden" onClick={() => setMenuOpen(false)}><X size={18} /></Button></div>
      <p className="mb-3 mt-12 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Workspace</p>
      <nav className="space-y-1">{available.map(item => <Button key={item.id} variant="ghost" onClick={() => { setSection(item.id); setMenuOpen(false); }} className={`h-11 w-full justify-start gap-3 px-3 ${current === item.id ? "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary" : "text-muted-foreground"}`}><item.icon size={18} />{item.label}{current === item.id && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-primary" />}</Button>)}</nav>
      <div className="mt-auto border-t border-border pt-6"><div className="mb-4 flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary"><Shield size={18} className="text-primary" /></div><div className="min-w-0"><p className="text-sm font-semibold">{access.mainAdmin ? "Main admin" : "Sub-admin"}</p><p className="truncate text-xs text-muted-foreground">{user?.email}</p></div></div><Button variant="ghost" className="w-full justify-start gap-3 text-muted-foreground" onClick={() => void logout()}><LogOut size={17} />Sign out</Button></div>
    </aside>
    {menuOpen && <div className="fixed inset-0 z-30 bg-background/80 lg:hidden" onClick={() => setMenuOpen(false)} />}
    <div className="lg:pl-64"><header className="flex h-20 items-center justify-between gap-4 border-b border-border px-5 md:px-10"><div className="flex items-center gap-3"><Button size="icon" variant="ghost" className="lg:hidden" aria-label="Open navigation" onClick={() => setMenuOpen(true)}><Menu size={20} /></Button><span className="text-sm text-muted-foreground">Admin console <span className="mx-3 text-border">/</span><span className="text-foreground">{active?.label}</span></span></div><span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground"><span className="h-1.5 w-1.5 rounded-full bg-primary" />Live</span></header>
      <main className="mx-auto max-w-7xl px-5 py-8 md:px-10 md:py-10"><div className="mb-8"><p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-primary">Sidoo control center</p><h1 className="text-3xl font-semibold">{current === "dashboard" ? "Dashboard" : active?.label}</h1></div>
        {current === "dashboard" ? <Dashboard access={access} navigate={setSection} /> : current === "monetization" ? (
          <div className="space-y-4">
            <MonetizationApplications />
            <MonetizationSettingsPanel access={access} />
          </div>
        ) : current === "settings" ? <RemoteSettings /> : current === "subadmins" ? <SubAdmins /> : <Records section={current} />}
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
  return <><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{metrics.map((metric, index) => <div key={metric.label} className="rounded-lg border border-border bg-card p-5"><div className="flex items-center justify-between"><p className="text-xs text-muted-foreground">{metric.label}</p><metric.icon size={17} className="text-primary" /></div><p className="mt-6 font-display text-3xl font-semibold">{metric.value}</p><p className="mt-3 text-[10px] uppercase tracking-widest text-muted-foreground">{index === 2 ? "Recorded AdMob revenue · USD" : "All time"}</p></div>)}</div>
    <div className="mt-10 flex items-center justify-between border-b border-border pb-4"><h2 className="text-lg font-semibold">Management</h2><Activity size={18} className="text-muted-foreground" /></div><div className="grid gap-x-8 md:grid-cols-2">{sections.filter(item => item.id !== "dashboard" && canManage(access, item.id === "reports" ? "videos" : item.id === "subadmins" ? "settings" : item.id)).map(item => <Button key={item.id} variant="ghost" className="h-20 justify-start gap-4 rounded-none border-b border-border px-0 hover:bg-transparent hover:text-primary" onClick={() => navigate(item.id)}><item.icon className="text-primary" size={21} /><span className="text-sm font-medium">{item.label}</span><ArrowRight className="ml-auto text-muted-foreground" size={17} /></Button>)}</div></>;
}

function Records({ section }: { section: "users" | "videos" | "withdraws" | "reports" }) {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<{ action: "block" | "delete-video"; id: string } | null>(null);
  const listFn = useServerFn(listAdminRecords);
  const actionFn = useServerFn(adminRecordAction);
  const earningFn = useServerFn(setUserEarning);
  const reviewFn = useServerFn(reviewWithdrawal);
  async function run(task: () => Promise<unknown>) {
    setBusy(true);
    try { await task(); toast.success("Updated successfully"); await client.invalidateQueries({ queryKey: ["admin"] }); }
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
    {query.isPending ? <Loading /> : query.isError ? <ErrorState retry={() => void query.refetch()} /> : query.data.count === 0 ? <EmptyState icon={section === "users" ? Users : section === "withdraws" ? ArrowDownLeft : section === "reports" ? Flag : Film} text={term ? "No users match your search" : `No ${section === "reports" ? "open reports" : section === "withdraws" ? "withdraw requests" : section} yet`} /> : <div className="overflow-x-auto rounded-lg border border-border"><table className="w-full min-w-[600px] text-left text-sm"><thead className="bg-card text-[10px] uppercase tracking-widest text-muted-foreground"><tr>{(section === "users" ? ["User", "Balance", "Status", "Actions"] : section === "videos" ? ["Video", "Creator", "Status", "Actions"] : section === "withdraws" ? ["Account", "Amount", "Method / number", "Status"] : ["Video / reason", "Reported by", "Date", "Actions"]).map(label => <th key={label} className="px-5 py-4 font-medium">{label}</th>)}</tr></thead><tbody>
      {query.data.users?.map(user => <tr key={user.id} className="border-t border-border"><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-xs text-primary">{user.display_name.slice(0, 2).toUpperCase() || "U"}</div><div><p className="font-medium">{user.display_name || user.username}</p><p className="text-xs text-muted-foreground">@{user.username}</p></div></div></td><td className="px-5 py-4 text-muted-foreground">{user.coins_balance.toLocaleString()} coins</td><td className="px-5 py-4"><Status label={user.is_banned ? "Blocked" : "Active"} /></td><td className="px-5 py-4"><Button size="sm" variant="outline" disabled={busy} onClick={() => user.is_banned ? void action("unblock", user.id) : setConfirm({ action: "block", id: user.id })}>{user.is_banned ? <Check size={14} /> : <Ban size={14} />}{user.is_banned ? "Unblock" : "Block"}</Button><Button size="sm" variant="outline" className="ml-2" disabled={busy} onClick={() => void run(() => earningFn({ data: { id: user.id, disabled: !user.earning_disabled } }))}>{user.earning_disabled ? "Earning ON" : "Earning OFF"}</Button>{user.earning_disabled && <p className="mt-1 text-xs text-primary">Earning paused</p>}</td></tr>)}
      {query.data.videos?.map(video => <tr key={video.id} className="border-t border-border"><td className="px-5 py-4"><div className="flex items-center gap-3"><div className="flex h-12 w-9 shrink-0 items-center justify-center overflow-hidden rounded bg-secondary">{video.thumbnail_url ? <img src={video.thumbnail_url} alt="" className="h-full w-full object-cover" /> : <Film size={16} className="text-muted-foreground" />}</div><p className="max-w-48 truncate font-medium">{video.title || "Untitled video"}</p></div></td><td className="px-5 py-4 text-muted-foreground">@{video.profiles?.username ?? "Unknown"}</td><td className="px-5 py-4"><Status label={video.is_removed ? "Removed" : video.moderation_status} /></td><td className="px-5 py-4"><div className="flex gap-2"><Button size="icon" variant="outline" title="Approve video" aria-label="Approve video" disabled={busy || (!video.is_removed && video.moderation_status === "approved")} onClick={() => void action("approve-video", video.id)}><Check size={16} /></Button><Button size="icon" variant="outline" title="Delete video" aria-label="Delete video" disabled={busy || video.is_removed} onClick={() => setConfirm({ action: "delete-video", id: video.id })}><Trash2 size={16} className="text-primary" /></Button></div></td></tr>)}
      {query.data.withdraws?.map(w => <tr key={w.id} className="border-t border-border"><td className="px-5 py-4"><p className="font-medium">{w.account_title}</p><p className="text-xs text-muted-foreground">@{w.profiles?.username ?? "Unknown"}</p></td><td className="px-5 py-4"><p>{Number(w.usd_amount) > 0 ? `$${Number(w.usd_amount).toFixed(2)} · ` : ""}Rs. {w.pkr_amount.toLocaleString()}</p><p className="text-xs text-muted-foreground">{w.coins_amount > 0 ? `${w.coins_amount.toLocaleString()} coins` : "Cash earnings"}</p></td><td className="px-5 py-4"><p>{w.method}</p><p className="text-xs text-muted-foreground">{w.account_number}</p></td><td className="px-5 py-4"><Status label={w.status} /><p className="mt-1 text-xs text-muted-foreground">{new Date(w.created_at).toLocaleDateString()}</p>{w.rejection_reason && <p className="mt-1 text-xs text-muted-foreground">{w.rejection_reason}</p>}{Number(w.usd_amount) > 0 && (w.status === "pending" || w.status === "waiting_approval") && <div className="mt-2 flex gap-2"><Button size="sm" disabled={busy} onClick={() => void run(() => reviewFn({ data: { id: w.id, decision: "approved", reason: "" } }))}><Check size={14} />Approve</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => { const reason = window.prompt("Reason for rejection", "Rejected by admin"); if (reason !== null) void run(() => reviewFn({ data: { id: w.id, decision: "rejected", reason } })); }}><X size={14} />Reject</Button></div>}</td></tr>)}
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
  return <><EarningControls /><ConfigForm initial={query.data} /></>;
}

function ConfigForm({ initial }: { initial: RemoteConfig }) {
  const [config, setConfig] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const fn = useServerFn(saveRemoteConfig);
  const client = useQueryClient();
  function update<K extends keyof RemoteConfig>(key: K, value: RemoteConfig[K]) { setConfig(previous => ({ ...previous, [key]: value })); setSaved(false); }
  async function save(e: FormEvent) { e.preventDefault(); setSaving(true); try { await fn({ data: config }); await client.invalidateQueries({ queryKey: ["admin", "settings"] }); setSaved(true); toast.success("Remote configuration saved"); } catch { toast.error("Check your settings and try again"); } finally { setSaving(false); } }
  const usage = uploadUsage(1, config.daily_upload_limit);
  return <form onSubmit={e => void save(e)} className="max-w-4xl"><section className="grid gap-8 border-b border-border pb-8 md:grid-cols-[200px_1fr]"><div><h2 className="font-semibold">App identity</h2><p className="mt-2 text-xs text-muted-foreground">Name, logo & announcement</p></div><div className="space-y-5"><Field label="App name"><Input required maxLength={60} value={config.app_name} onChange={e => update("app_name", e.target.value)} /></Field><Field label="Logo image URL"><Input type="url" placeholder="https://…" value={config.logo_url} onChange={e => update("logo_url", e.target.value)} /></Field>{config.logo_url && <img src={config.logo_url} alt="App logo preview" className="h-14 w-14 rounded-md object-contain" />}<Field label="Announcement"><textarea aria-label="Announcement" maxLength={1000} rows={3} value={config.announcement} onChange={e => update("announcement", e.target.value)} className="w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm outline-none focus:ring-1 focus:ring-ring" /></Field></div></section>
    <section className="grid gap-8 border-b border-border py-8 md:grid-cols-[200px_1fr]"><div><h2 className="font-semibold">Earnings & withdrawals</h2><CircleDollarSign className="mt-3 text-primary" size={20} /></div><div className="grid gap-5 sm:grid-cols-2"><Field label="PKR per 1,000 coins"><Input type="number" min={0.01} step="0.01" required value={config.coins_per_1000_pkr} onChange={e => update("coins_per_1000_pkr", Number(e.target.value))} /></Field><Field label="Minimum withdraw (coins)"><Input type="number" min={0} step={1} required value={config.minimum_withdraw_coins} onChange={e => update("minimum_withdraw_coins", Number(e.target.value))} /></Field></div></section>
    <section className="grid gap-8 border-b border-border py-8 md:grid-cols-[200px_1fr]"><div><h2 className="font-semibold">Daily upload limit</h2><p className="mt-2 text-xs text-muted-foreground">Resets at 00:00 UTC</p></div><div><Field label="Videos per day"><Select value={String(config.daily_upload_limit)} onValueChange={value => update("daily_upload_limit", Number(value))}><SelectTrigger aria-label="Videos per day"><SelectValue /></SelectTrigger><SelectContent className="admin-theme">{UPLOAD_LIMITS.map(limit => <SelectItem key={limit} value={String(limit)}>{limit === 0 ? "Unlimited" : `${limit} videos`}</SelectItem>)}</SelectContent></Select></Field><div className="mt-4 flex flex-wrap items-center gap-3 text-xs"><span className="text-muted-foreground">Counter preview</span><span className="font-semibold text-primary">{usage.label}</span></div>{config.daily_upload_limit !== 0 && <p className="mt-2 text-xs text-muted-foreground">At limit: Aaj ki limit khatam ho gay</p>}</div></section>
    <div className="mt-7 flex items-center justify-end gap-4">{saved && <span className="flex items-center gap-2 text-xs text-primary"><CheckCircle2 size={15} />Saved</span>}<Button type="submit" disabled={saving}>{saving ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}Save configuration</Button></div>
  </form>;
}

function SubAdmins() {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [chosen, setChosen] = useState<{ id: string; username: string } | null>(null);
  const [permissions, setPermissions] = useState({ manage_users: true, manage_videos: false, manage_withdraws: false });
  const [busy, setBusy] = useState(false);
  const list = useServerFn(listAdminRecords);
  const create = useServerFn(createSubAdmin);
  const remove = useServerFn(adminRecordAction);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["admin", "subadmins", page], queryFn: () => list({ data: { section: "subadmins", page, search: "" } }) });
  const candidates = useQuery({ queryKey: ["admin", "candidates", term], queryFn: () => list({ data: { section: "users", page: 0, search: term } }), enabled: term.length > 0 });
  async function submit(e: FormEvent) { e.preventDefault(); if (!chosen) return; setBusy(true); try { await create({ data: { user_id: chosen.id, ...permissions } }); toast.success("Sub-admin access saved"); setChosen(null); setTerm(""); setSearch(""); await client.invalidateQueries({ queryKey: ["admin", "subadmins"] }); } catch (error) { toast.error(error instanceof Error ? error.message : "Could not create sub-admin"); } finally { setBusy(false); } }
  async function revoke(id: string) { setBusy(true); try { await remove({ data: { action: "remove-subadmin", id } }); await client.invalidateQueries({ queryKey: ["admin"] }); toast.success("Sub-admin access removed"); } catch { toast.error("Could not remove access"); } finally { setBusy(false); } }
  return <><section className="mb-9 max-w-2xl border-b border-border pb-8"><h2 className="text-lg font-semibold">Create sub-admin</h2><p className="mt-2 text-sm text-muted-foreground">Choose an existing Sidoo account.</p><div className="mt-5 flex gap-2"><Input aria-label="Search sub-admin account" placeholder="Search username" value={search} onChange={e => setSearch(e.target.value)} /><Button size="icon" variant="secondary" aria-label="Find account" onClick={() => setTerm(search)}><Search size={17} /></Button></div>{candidates.isFetching && <p className="mt-3 text-xs text-muted-foreground">Finding accounts…</p>}{candidates.isError && <p role="alert" className="mt-3 text-xs text-primary">Account search failed. Try again.</p>}{candidates.data?.users && !chosen && <div className="mt-2 max-h-44 overflow-y-auto">{candidates.data.users.length === 0 ? <p className="py-3 text-xs text-muted-foreground">No accounts found.</p> : candidates.data.users.map(candidate => <Button key={candidate.id} variant="ghost" className="w-full justify-start" disabled={candidate.is_banned} onClick={() => setChosen({ id: candidate.id, username: candidate.username })}>@{candidate.username}{candidate.is_banned && " · Blocked"}<Plus size={14} className="ml-auto" /></Button>)}</div>}
    <form onSubmit={e => void submit(e)} className="mt-5">{chosen && <p className="mb-4 flex items-center gap-2 text-sm text-primary"><Check size={15} />@{chosen.username}<Button variant="ghost" size="icon" aria-label="Clear selected account" onClick={() => setChosen(null)}><X size={14} /></Button></p>}<div className="space-y-4">{([["manage_users", "Manage users"], ["manage_videos", "Manage videos & reports"], ["manage_withdraws", "View withdrawals"]] as const).map(([key, label]) => <label key={key} className="flex items-center justify-between text-sm"><span>{label}</span><Switch checked={permissions[key]} onCheckedChange={checked => setPermissions(value => ({ ...value, [key]: checked }))} /></label>)}</div><div className="mt-6 flex flex-wrap items-center justify-between gap-4"><p className="flex items-center gap-2 text-xs text-muted-foreground"><LockKeyhole size={13} />Settings access is never granted.</p><Button type="submit" disabled={!chosen || busy || !Object.values(permissions).some(Boolean)}><Plus size={16} />Create sub-admin</Button></div></form></section>
    <h2 className="mb-5 text-lg font-semibold">Active sub-admins</h2>{query.isPending ? <Loading /> : query.isError ? <ErrorState retry={() => void query.refetch()} /> : query.data.count === 0 ? <EmptyState icon={ShieldCheck} text="No sub-admins yet" /> : <div className="divide-y divide-border">{query.data.subadmins?.map(admin => <div key={admin.user_id} className="flex flex-wrap items-center justify-between gap-4 py-5"><div><p className="text-sm font-semibold">{admin.profiles?.display_name || admin.profiles?.username}</p><p className="mt-1 text-xs text-muted-foreground">@{admin.profiles?.username} · {[admin.manage_users && "Users", admin.manage_videos && "Videos", admin.manage_withdraws && "Withdrawals"].filter(Boolean).join(" / ")}</p></div><Button variant="outline" size="sm" disabled={busy} onClick={() => void revoke(admin.user_id)}><Trash2 size={14} />Remove access</Button></div>)}</div>}<Pagination page={page} count={query.data?.count ?? 0} change={setPage} /></>;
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
