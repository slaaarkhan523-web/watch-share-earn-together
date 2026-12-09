import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertCircle,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Info,
  Loader2,
  RefreshCw,
  Send,
  Users,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  getCreatorEarningsHistory,
  getCreatorMonetizationStatus,
  submitMonetizationApplication,
  syncReferralActivity,
  type CreatorMonetizationStatus,
  type RequirementProgressRow,
} from "@/lib/monetization-dashboard.functions";

const numberFmt = new Intl.NumberFormat("en-US");
const moneyFmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function fmtDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

type RowState = "completed" | "in_progress" | "not_eligible";

function rowState(row: RequirementProgressRow): RowState {
  if (row.required <= 0 || row.current >= row.required) return "completed";
  return row.current > 0 ? "in_progress" : "not_eligible";
}

const stateStyle: Record<RowState, { label: string; chip: string; bar: string }> = {
  completed: {
    label: "Completed",
    chip: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
    bar: "bg-emerald-500",
  },
  in_progress: {
    label: "In progress",
    chip: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    bar: "bg-amber-500",
  },
  not_eligible: {
    label: "Not eligible",
    chip: "bg-muted text-muted-foreground border-border",
    bar: "bg-muted-foreground/40",
  },
};

function formatValue(row: RequirementProgressRow, value: number) {
  return numberFmt.format(Math.max(0, Math.round(value)));
}

function RequirementCard({ row }: { row: RequirementProgressRow }) {
  const state = rowState(row);
  const style = stateStyle[state];
  const percent = row.required <= 0 ? 100 : Math.min(100, Math.round((row.current / row.required) * 100));
  const remaining = Math.max(0, row.required - row.current);

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">{row.label}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {formatValue(row, row.current)} / {formatValue(row, row.required)}
            {row.unit === "days" ? " days" : ""}
            {row.key === "eligible_views" && row.window_days
              ? ` • last ${row.window_days} days`
              : ""}
          </p>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${style.chip}`}>
          {style.label}
        </span>
      </div>
      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div className={`h-full rounded-full transition-all ${style.bar}`} style={{ width: `${percent}%` }} />
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">
        {state === "completed"
          ? "Requirement met"
          : `You still need ${formatValue(row, remaining)}${row.unit === "days" ? " days" : ""} more`}
      </p>
    </div>
  );
}

function StatTile({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3.5">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="h-3.5 w-3.5" />
        <span className="text-[11px] uppercase tracking-wide">{label}</span>
      </div>
      <p className="mt-1 text-lg font-semibold text-foreground">{value}</p>
      {hint ? <p className="text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function EarningsPanel({ status }: { status: CreatorMonetizationStatus }) {
  const earningsFn = useServerFn(getCreatorEarningsHistory);
  const history = useQuery({
    queryKey: ["creator-earnings-history"],
    queryFn: () => earningsFn(),
    staleTime: 60_000,
  });

  const provider = status.payout?.provider ?? "none";
  const configured = provider !== "none" && Boolean(status.payout?.earnings_enabled);

  return (
    <section className="mt-4 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2">
        <CircleDollarSign className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Earnings</h2>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <StatTile icon={Clock} label="Pending" value={moneyFmt.format(status.earnings.pending_usd)} />
        <StatTile icon={CheckCircle2} label="Approved" value={moneyFmt.format(status.earnings.approved_usd)} />
        <StatTile icon={CircleDollarSign} label="Paid" value={moneyFmt.format(status.earnings.paid_usd)} />
        <StatTile icon={BadgeCheck} label="Verified total" value={moneyFmt.format(status.earnings.verified_total_usd)} />
      </div>

      {!configured ? (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[11px] text-amber-200">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            No advertising provider is configured yet, so earnings stay at {moneyFmt.format(0)}. Sidoo only records
            revenue that a real advertising provider has reported and an admin has verified — never simulated amounts.
          </span>
        </div>
      ) : (
        <p className="mt-3 text-[11px] text-muted-foreground">
          Revenue from <span className="font-medium text-foreground">{provider}</span> • creator share{" "}
          {status.payout?.revenue_share_percent ?? 0}% • minimum payout{" "}
          {moneyFmt.format(status.payout?.min_payout_usd ?? 0)}
        </p>
      )}

      {history.isLoading ? (
        <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" /> Loading verified revenue…
        </div>
      ) : history.data && history.data.length > 0 ? (
        <ul className="mt-3 divide-y divide-border">
          {history.data.map((event) => (
            <li key={event.id} className="flex items-center justify-between gap-3 py-2 text-[11px]">
              <div>
                <p className="font-medium text-foreground">{fmtDate(event.event_date)}</p>
                <p className="text-muted-foreground">
                  {numberFmt.format(event.eligible_views)} eligible views • {event.provider} • {event.status}
                </p>
              </div>
              <span className="font-semibold text-foreground">{moneyFmt.format(event.creator_earnings_usd)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[11px] text-muted-foreground">
          No verified revenue yet. Earnings appear only after an advertising provider reports revenue for your eligible
          views and an admin verifies it.
        </p>
      )}
    </section>
  );
}

export function CreatorMonetizationDashboard() {
  const queryClient = useQueryClient();
  const statusFn = useServerFn(getCreatorMonetizationStatus);
  const submitFn = useServerFn(submitMonetizationApplication);
  const syncFn = useServerFn(syncReferralActivity);

  const statusQuery = useQuery({
    queryKey: ["creator-monetization-status"],
    queryFn: () => statusFn(),
    staleTime: 30_000,
  });

  const submit = useMutation({
    mutationFn: () => submitFn(),
    onSuccess: (result) => {
      toast.success(
        result.status === "approved" ? "Monetization approved" : "Application submitted for review",
      );
      void queryClient.invalidateQueries({ queryKey: ["creator-monetization-status"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const refreshReferrals = useMutation({
    mutationFn: () => syncFn(),
    onSuccess: (summary) => {
      toast.success(`Referral activity refreshed — ${summary.active} active, ${summary.inactive} inactive`);
      void queryClient.invalidateQueries({ queryKey: ["creator-monetization-status"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const status = statusQuery.data;

  const missing = useMemo(
    () =>
      (status?.requirements_rows ?? []).filter(
        (row) => row.required > 0 && row.current < row.required,
      ),
    [status],
  );

  if (statusQuery.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your monetization status…
      </div>
    );
  }

  if (statusQuery.isError) {
    return (
      <div className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
        <p className="font-semibold">We could not load your monetization status.</p>
        <p className="mt-1 text-[12px] opacity-90">{(statusQuery.error as Error).message}</p>
        <Button className="mt-3" size="sm" variant="outline" onClick={() => void statusQuery.refetch()}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Try again
        </Button>
      </div>
    );
  }

  if (!status) return null;

  const pendingApplication = status.application?.status === "pending" ? status.application : null;
  const approved = status.application?.status === "approved";
  const rejected = status.application?.status === "rejected" ? status.application : null;
  const canApply =
    status.requirements_met && status.applications_enabled && !pendingApplication && !approved;

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-foreground">Creator Monetization</h1>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Every requirement below is checked on the server against real activity. Requirements version{" "}
              {status.requirements_version}
              {status.effective_from ? ` • effective ${fmtDate(status.effective_from)}` : ""}
            </p>
          </div>
          <span
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              status.monetization_active
                ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-400"
                : approved
                  ? "border-amber-500/30 bg-amber-500/15 text-amber-300"
                  : "border-border bg-muted text-muted-foreground"
            }`}
          >
            {status.monetization_active
              ? "Monetization active"
              : approved
                ? "Approved — waiting for ad provider"
                : "Not monetized"}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <StatTile icon={Users} label="Followers" value={numberFmt.format(status.metrics.followers)} />
          <StatTile icon={Video} label="Original videos" value={numberFmt.format(status.metrics.original_public_videos)} />
          <StatTile
            icon={Users}
            label="Active referrals"
            value={numberFmt.format(status.metrics.active_referrals)}
            hint={`${numberFmt.format(status.referrals.inactive)} inactive • ${numberFmt.format(status.referrals.pending)} pending`}
          />
          <StatTile
            icon={CalendarClock}
            label="Account age"
            value={`${numberFmt.format(status.metrics.account_age_days)} days`}
          />
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-foreground">Requirements</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {status.requirements_rows.map((row) => (
            <RequirementCard key={row.key} row={row} />
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-foreground">Application</h2>
          <Button
            size="sm"
            variant="outline"
            onClick={() => refreshReferrals.mutate()}
            disabled={refreshReferrals.isPending}
          >
            {refreshReferrals.isPending ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
            )}
            Refresh referral activity
          </Button>
        </div>

        {pendingApplication ? (
          <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-[12px] text-amber-200">
            <p className="font-semibold">Under review</p>
            <p className="mt-0.5">
              Submitted {fmtDate(pendingApplication.submitted_at)} against requirements version{" "}
              {pendingApplication.requirements_version}. You will be notified when an admin decides.
            </p>
          </div>
        ) : approved ? (
          <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-[12px] text-emerald-300">
            <p className="font-semibold">Approved {fmtDate(status.application?.reviewed_at)}</p>
            <p className="mt-0.5">
              {status.monetization_active
                ? "Your account is monetized. Verified revenue appears in the earnings panel."
                : "Monetization turns on once an advertising provider and revenue sharing are configured by an admin."}
            </p>
          </div>
        ) : (
          <>
            {rejected ? (
              <div className="mt-3 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-[12px] text-destructive">
                <p className="font-semibold">Application rejected {fmtDate(rejected.reviewed_at)}</p>
                <p className="mt-0.5">{rejected.rejection_reason || "No reason was recorded."}</p>
              </div>
            ) : null}

            {!status.applications_enabled ? (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-[11px] text-muted-foreground">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>Applications are currently closed by the Sidoo team.</span>
              </div>
            ) : missing.length > 0 ? (
              <div className="mt-3 rounded-lg border border-border bg-muted/40 p-3 text-[11px] text-muted-foreground">
                <p className="font-semibold text-foreground">You still need to complete:</p>
                <ul className="mt-1 list-inside list-disc space-y-0.5">
                  {missing.map((row) => (
                    <li key={row.key}>
                      {formatValue(row, Math.max(0, row.required - row.current))}
                      {row.unit === "days" ? " days" : ""} more {row.label.toLowerCase()}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-3 text-[12px] text-emerald-400">
                All active requirements are met. Submitting sends your server-verified eligibility snapshot for review.
              </p>
            )}

            <Button
              className="mt-3 w-full"
              disabled={!canApply || submit.isPending}
              onClick={() => submit.mutate()}
            >
              {submit.isPending ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Send className="mr-1.5 h-4 w-4" />
              )}
              {rejected ? "Apply again" : "Apply for Monetization"}
            </Button>
          </>
        )}

        <p className="mt-3 text-[11px] text-muted-foreground">
          Referrals count only while the invited user opens Sidoo and publishes a new original public video within the
          same {status.requirements?.referral_inactivity_days ?? 15}-day activity period. Deleted, private, copied or
          fraudulent posts never count, and a referral becomes active again as soon as the invited user completes both
          actions.
        </p>
      </section>

      <EarningsPanel status={status} />
    </div>
  );
}
