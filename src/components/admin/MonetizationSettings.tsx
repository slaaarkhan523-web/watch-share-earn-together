import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertTriangle, CalendarClock, History, Loader2, LockKeyhole, Save, ShieldCheck, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FUTURE_REQUIREMENT_TARGETS,
  INITIAL_MONETIZATION_SETTINGS,
  NUMERIC_REQUIREMENT_FIELDS,
  REQUIREMENT_LABELS,
  describeRequirementValue,
  diffRequirements,
  formatNumber,
  isFutureEffective,
  isMajorChange,
  monetizationSettingsSchema,
  type MonetizationSettings,
  type RequirementField,
} from "@/lib/monetization-rules";
import type { AdminAccess } from "@/lib/admin-rules";
import {
  getMonetizationAudit,
  getMonetizationSettings,
  saveMonetizationPayoutSettings,
  saveMonetizationSettings,
} from "@/lib/monetization.functions";

const FIELD_ORDER: RequirementField[] = [
  "min_followers",
  "min_eligible_views",
  "views_period_days",
  "min_likes",
  "min_active_referrals",
  "referral_inactivity_days",
  "min_account_age_days",
  "min_original_public_videos",
  "applications_enabled",
  "review_mode",
  "reapply_after_days",
];

function toLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

export function MonetizationSettingsPanel({ access }: { access: AdminAccess }) {
  const queryClient = useQueryClient();
  const fetchSettings = useServerFn(getMonetizationSettings);
  const saveSettings = useServerFn(saveMonetizationSettings);
  const savePayout = useServerFn(saveMonetizationPayoutSettings);
  const fetchAudit = useServerFn(getMonetizationAudit);

  const settingsQuery = useQuery({ queryKey: ["monetization", "settings"], queryFn: () => fetchSettings(), retry: false });
  const auditQuery = useQuery({ queryKey: ["monetization", "audit"], queryFn: () => fetchAudit({ data: { limit: 25 } }), retry: false });

  const active = settingsQuery.data?.active ?? null;
  const canEdit = Boolean(settingsQuery.data?.can_edit) && access.monetization || Boolean(settingsQuery.data?.can_edit) || access.mainAdmin;

  const [form, setForm] = useState<MonetizationSettings>(active ?? INITIAL_MONETIZATION_SETTINGS);
  const [errors, setErrors] = useState<Partial<Record<RequirementField, string>>>({});
  const [effectiveMode, setEffectiveMode] = useState<"now" | "scheduled">("now");
  const [effectiveLocal, setEffectiveLocal] = useState(() => toLocalInput(new Date(Date.now() + 60 * 60 * 1000)));
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [payoutShare, setPayoutShare] = useState(50);
  const [payoutProvider, setPayoutProvider] = useState("none");
  const [payoutMin, setPayoutMin] = useState(10);
  const [payoutEnabled, setPayoutEnabled] = useState(false);
  const [payoutSaving, setPayoutSaving] = useState(false);

  useEffect(() => {
    if (!active) return;
    setForm(active);
    setErrors({});
  }, [active?.version, active?.effective_from]);

  useEffect(() => {
    const payout = settingsQuery.data?.payout;
    if (!payout) return;
    setPayoutShare(payout.revenue_share_percent);
    setPayoutProvider(payout.provider);
    setPayoutMin(payout.min_payout_usd);
    setPayoutEnabled(payout.earnings_enabled);
  }, [settingsQuery.data?.payout?.updated_at, settingsQuery.data?.payout?.provider]);

  const baseline = active ?? INITIAL_MONETIZATION_SETTINGS;
  const changes = useMemo(() => diffRequirements(baseline, form), [baseline, form]);
  const major = isMajorChange(changes);
  const editable = canEdit && Boolean(settingsQuery.data?.can_edit);

  function setField(field: RequirementField, value: number | boolean | string) {
    setForm(prev => ({ ...prev, [field]: value }) as MonetizationSettings);
    setErrors(prev => ({ ...prev, [field]: undefined }));
  }

  function reset() {
    setForm(baseline);
    setErrors({});
    setEffectiveMode("now");
    toast.info("Changes cancelled");
  }

  function requestSave() {
    const parsed = monetizationSettingsSchema.safeParse(form);
    if (!parsed.success) {
      const nextErrors: Partial<Record<RequirementField, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as RequirementField | undefined;
        if (field && !nextErrors[field]) nextErrors[field] = issue.message;
      }
      setErrors(nextErrors);
      toast.error("Fix the highlighted values before saving");
      return;
    }
    if (changes.length === 0 && effectiveMode === "now") {
      toast.info("No requirement changes to save");
      return;
    }
    if (effectiveMode === "scheduled") {
      const when = new Date(effectiveLocal);
      if (Number.isNaN(when.getTime())) {
        toast.error("Enter a valid effective date and time");
        return;
      }
      if (!isFutureEffective(when.toISOString())) {
        toast.error("A scheduled effective date must be in the future");
        return;
      }
    }
    setConfirmOpen(true);
  }

  async function confirmSave() {
    const parsed = monetizationSettingsSchema.safeParse(form);
    if (!parsed.success) { setConfirmOpen(false); return; }
    const effectiveFrom = effectiveMode === "scheduled" ? new Date(effectiveLocal).toISOString() : null;
    setSaving(true);
    try {
      const result = await saveSettings({ data: { settings: parsed.data, effectiveFrom } });
      toast.success(
        effectiveFrom
          ? `Requirement set v${result.version} scheduled for ${formatDateTime(result.effectiveFrom)}`
          : `Requirement set v${result.version} is now active`,
      );
      setConfirmOpen(false);
      await queryClient.invalidateQueries({ queryKey: ["monetization"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save monetization requirements");
    } finally {
      setSaving(false);
    }
  }

  async function savePayoutSettings() {
    if (!Number.isFinite(payoutShare) || payoutShare < 0 || payoutShare > 100) {
      toast.error("Revenue share must be between 0 and 100");
      return;
    }
    setPayoutSaving(true);
    try {
      await savePayout({ data: { revenueSharePercent: payoutShare, provider: payoutProvider, minPayoutUsd: payoutMin, earningsEnabled: payoutEnabled } });
      toast.success("Revenue settings saved");
      await queryClient.invalidateQueries({ queryKey: ["monetization"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save revenue settings");
    } finally {
      setPayoutSaving(false);
    }
  }

  if (settingsQuery.isPending) {
    return <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-8 text-sm text-muted-foreground"><Loader2 className="animate-spin text-primary" size={18} /> Loading monetization settings…</div>;
  }

  if (settingsQuery.isError) {
    return <div className="rounded-lg border border-border bg-card p-8">
      <p className="text-sm font-semibold">Monetization settings could not be loaded</p>
      <p className="mt-2 text-sm text-muted-foreground">{settingsQuery.error instanceof Error ? settingsQuery.error.message : "Please try again."}</p>
      <Button variant="secondary" className="mt-4" onClick={() => void settingsQuery.refetch()}>Retry</Button>
    </div>;
  }

  const scheduled = settingsQuery.data?.scheduled ?? [];

  return <div className="space-y-6">
    {!editable && <div role="status" className="flex items-start gap-3 rounded-lg border border-border bg-card p-4 text-sm">
      <LockKeyhole size={18} className="mt-0.5 shrink-0 text-muted-foreground" />
      <div><p className="font-semibold">View only</p><p className="mt-1 text-muted-foreground">You can review monetization requirements but only the super admin (or a sub-admin explicitly granted monetization access) can change them.</p></div>
    </div>}

    <section className="rounded-lg border border-border bg-card">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-5">
        <div>
          <h2 className="text-lg font-semibold">Creator eligibility requirements</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Active version {active ? `v${active.version}` : "—"} · in effect since {formatDateTime(active?.effective_from)}. Every change creates a new version, so history is never overwritten.
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wide ${form.applications_enabled ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
          {form.applications_enabled ? "Applications open" : "Applications closed"}
        </span>
      </header>

      <div className="grid gap-5 p-5 md:grid-cols-2">
        {FIELD_ORDER.filter(field => field !== "applications_enabled" && field !== "review_mode").map(field => {
          const meta = REQUIREMENT_LABELS[field];
          const isNumeric = (NUMERIC_REQUIREMENT_FIELDS as readonly string[]).includes(field);
          return <label key={field} className="block space-y-1.5 text-sm">
            <span className="font-medium">{meta.label}</span>
            {isNumeric
              ? <Input type="number" min={0} inputMode="numeric" disabled={!editable} value={String(form[field])} onChange={event => setField(field, Number(event.target.value))} aria-invalid={Boolean(errors[field])} className="h-11" />
              : null}
            <span className="block text-xs text-muted-foreground">{meta.hint}</span>
            {errors[field] && <span className="block text-xs text-destructive">{errors[field]}</span>}
          </label>;
        })}
      </div>

      <div className="grid gap-5 border-t border-border p-5 md:grid-cols-2">
        <label className="flex items-start justify-between gap-4 text-sm">
          <span><span className="font-medium">Accept monetization applications</span><span className="mt-1 block text-xs text-muted-foreground">{REQUIREMENT_LABELS.applications_enabled.hint}</span></span>
          <input type="checkbox" className="mt-1 h-5 w-5 accent-primary" disabled={!editable} checked={form.applications_enabled} onChange={event => setField("applications_enabled", event.target.checked)} />
        </label>
        <label className="block space-y-1.5 text-sm">
          <span className="font-medium">Application review</span>
          <select className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm" disabled={!editable} value={form.review_mode} onChange={event => setField("review_mode", event.target.value)}>
            <option value="manual">Manual review by an admin</option>
            <option value="auto_approve">Auto-approve after a server eligibility re-check</option>
          </select>
          <span className="block text-xs text-muted-foreground">{REQUIREMENT_LABELS.review_mode.hint}</span>
        </label>
      </div>

      <div className="border-t border-border p-5">
        <p className="text-sm font-medium">Future requirement targets</p>
        <p className="mt-1 text-xs text-muted-foreground">These only fill the form. Nothing is applied until you save.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {FUTURE_REQUIREMENT_TARGETS.map(target => <Button key={target.id} type="button" variant="secondary" size="sm" disabled={!editable} onClick={() => setForm(prev => ({ ...prev, ...target.values }))}>
            {target.label}
          </Button>)}
        </div>
      </div>

      <div className="border-t border-border p-5">
        <p className="text-sm font-medium">When should this take effect?</p>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="flex items-center gap-2 text-sm"><input type="radio" name="effective" className="accent-primary" disabled={!editable} checked={effectiveMode === "now"} onChange={() => setEffectiveMode("now")} /> Immediately</label>
          <label className="flex items-center gap-2 text-sm"><input type="radio" name="effective" className="accent-primary" disabled={!editable} checked={effectiveMode === "scheduled"} onChange={() => setEffectiveMode("scheduled")} /> On a future date</label>
          {effectiveMode === "scheduled" && <Input type="datetime-local" className="h-11 sm:w-64" disabled={!editable} value={effectiveLocal} onChange={event => setEffectiveLocal(event.target.value)} aria-label="Effective date and time" />}
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border p-5">
        <p className="text-xs text-muted-foreground">{changes.length === 0 ? "No unsaved changes" : `${changes.length} unsaved change${changes.length === 1 ? "" : "s"}${major ? " · affects eligibility" : ""}`}</p>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={reset} disabled={!editable || changes.length === 0 || saving}>Cancel</Button>
          <Button type="button" onClick={requestSave} disabled={!editable || saving}>{saving ? <Loader2 className="animate-spin" size={16} /> : <><Save size={16} /> Save requirements</>}</Button>
        </div>
      </footer>
    </section>

    {scheduled.length > 0 && <section className="rounded-lg border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold"><CalendarClock size={16} /> Scheduled requirement sets</h2>
      <ul className="mt-3 space-y-2 text-sm">
        {scheduled.map(row => <li key={row.version} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
          <span>v{row.version} · {formatNumber(row.min_followers)} followers · {formatNumber(row.min_eligible_views)} views · {formatNumber(row.min_likes)} likes · {formatNumber(row.min_active_referrals)} referrals</span>
          <span className="text-xs text-muted-foreground">starts {formatDateTime(row.effective_from)}</span>
        </li>)}
      </ul>
    </section>}

    <section className="rounded-lg border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck size={18} /> Revenue and payout settings</h2>
      <p className="mt-1 text-sm text-muted-foreground">Earnings only ever come from verified advertising revenue reported by a configured provider. No fixed per-view rate is promised anywhere in the app.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="block space-y-1.5 text-sm"><span className="font-medium">Creator revenue share (%)</span><Input type="number" min={0} max={100} step="0.5" className="h-11" disabled={!settingsQuery.data?.is_super_admin} value={String(payoutShare)} onChange={event => setPayoutShare(Number(event.target.value))} /></label>
        <label className="block space-y-1.5 text-sm"><span className="font-medium">Advertising provider</span><Input className="h-11" disabled={!settingsQuery.data?.is_super_admin} value={payoutProvider} onChange={event => setPayoutProvider(event.target.value)} placeholder="none" /><span className="block text-xs text-muted-foreground">Leave as “none” until a provider integration is configured and verified.</span></label>
        <label className="block space-y-1.5 text-sm"><span className="font-medium">Minimum payout (USD)</span><Input type="number" min={0} step="0.01" className="h-11" disabled={!settingsQuery.data?.is_super_admin} value={String(payoutMin)} onChange={event => setPayoutMin(Number(event.target.value))} /></label>
        <label className="flex items-start justify-between gap-4 text-sm"><span><span className="font-medium">Enable creator earnings</span><span className="mt-1 block text-xs text-muted-foreground">Turns real earnings on. Keep off until a legitimate provider and payout verification are in place.</span></span><input type="checkbox" className="mt-1 h-5 w-5 accent-primary" disabled={!settingsQuery.data?.is_super_admin} checked={payoutEnabled} onChange={event => setPayoutEnabled(event.target.checked)} /></label>
      </div>
      <div className="mt-4 flex justify-end"><Button type="button" onClick={() => void savePayoutSettings()} disabled={!settingsQuery.data?.is_super_admin || payoutSaving}>{payoutSaving ? <Loader2 className="animate-spin" size={16} /> : <><Save size={16} /> Save revenue settings</>}</Button></div>
      {!settingsQuery.data?.is_super_admin && <p className="mt-2 text-right text-xs text-muted-foreground">Only the super admin can change revenue settings.</p>}
    </section>

    <section className="rounded-lg border border-border bg-card p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><History size={18} /> Change history</h2>
      <p className="mt-1 text-sm text-muted-foreground">Append-only audit log of every requirement change.</p>
      {auditQuery.isPending ? <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="animate-spin" size={16} /> Loading history…</p>
        : auditQuery.isError ? <p className="mt-4 text-sm text-muted-foreground">Change history is unavailable right now.</p>
          : (auditQuery.data ?? []).length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No changes recorded yet. The seeded initial requirement set is the starting point.</p>
            : <ul className="mt-4 space-y-3 text-sm">
              {(auditQuery.data ?? []).map(entry => <li key={entry.id} className="rounded-md border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{entry.action === "requirements_saved" ? "Requirements changed" : "Revenue settings changed"}</span>
                  <span className="text-xs text-muted-foreground">{formatDateTime(entry.created_at)}</span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">By {entry.actor_email ?? "unknown admin"}</p>
                {entry.changed_fields.length > 0 && <ul className="mt-2 space-y-1 text-xs">
                  {entry.changed_fields.map(field => <li key={field} className="flex flex-wrap items-center gap-1.5">
                    <span className="text-muted-foreground">{REQUIREMENT_LABELS[field as RequirementField]?.label ?? field}:</span>
                    <span className="rounded bg-muted px-1.5 py-0.5">{describeRequirementValue(field as RequirementField, (entry.previous as Record<string, number | boolean | string> | null)?.[field] ?? "—")}</span>
                    <span aria-hidden>→</span>
                    <span className="rounded bg-primary/10 px-1.5 py-0.5 text-primary">{describeRequirementValue(field as RequirementField, (entry.next as Record<string, number | boolean | string> | null)?.[field] ?? "—")}</span>
                  </li>)}
                </ul>}
              </li>)}
            </ul>}
    </section>

    {confirmOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-labelledby="monetization-confirm-title">
      <div className="w-full max-w-lg rounded-lg border border-border bg-card p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 id="monetization-confirm-title" className="flex items-center gap-2 text-lg font-semibold">{major ? <AlertTriangle size={18} className="text-primary" /> : null}{effectiveMode === "scheduled" ? "Schedule these requirements?" : "Apply these requirements?"}</h3>
          <Button size="icon" variant="ghost" aria-label="Close confirmation" onClick={() => setConfirmOpen(false)}><X size={18} /></Button>
        </div>
        {major && <p className="mt-2 rounded-md border border-primary/30 bg-primary/10 p-3 text-sm">This makes monetization harder for creators{effectiveMode === "scheduled" ? " starting on the selected date" : " immediately"}. Review the changes carefully.</p>}
        <ul className="mt-4 max-h-64 space-y-2 overflow-y-auto text-sm">
          {changes.length === 0 ? <li className="text-muted-foreground">No requirement values changed.</li> : changes.map(change => <li key={change.field} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
            <span className="font-medium">{REQUIREMENT_LABELS[change.field].label}</span>
            <span className="text-xs"><span className="text-muted-foreground line-through">{describeRequirementValue(change.field, change.previous)}</span> → <span className="font-semibold text-primary">{describeRequirementValue(change.field, change.next)}</span></span>
          </li>)}
        </ul>
        <p className="mt-3 text-xs text-muted-foreground">{effectiveMode === "scheduled" ? `Takes effect ${formatDateTime(new Date(effectiveLocal).toISOString())}.` : "Takes effect immediately."} The previous version stays in the audit log.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={saving}>Cancel</Button>
          <Button onClick={() => void confirmSave()} disabled={saving}>{saving ? <Loader2 className="animate-spin" size={16} /> : "Confirm and save"}</Button>
        </div>
      </div>
    </div>}
  </div>;
}
