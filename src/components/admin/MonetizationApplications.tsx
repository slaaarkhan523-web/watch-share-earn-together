import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BadgeCheck, CheckCircle2, Loader2, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  listMonetizationApplications,
  reviewMonetizationApplication,
  type AdminApplication,
} from "@/lib/monetization-dashboard.functions";

function fmtDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function metricLine(app: AdminApplication) {
  const metrics = (app.metrics ?? {}) as Record<string, unknown>;
  const num = (key: string) => {
    const value = metrics[key];
    return typeof value === "number" ? value.toLocaleString("en-US") : "0";
  };
  const referrals = (metrics.referrals ?? {}) as Record<string, unknown>;
  const active = typeof referrals.active === "number" ? referrals.active.toLocaleString("en-US") : "0";
  return `Followers ${num("followers")} • Eligible views ${num("eligible_views")} • Likes ${num("likes")} • Active referrals ${active} • Original videos ${num("original_public_videos")}`;
}

function ApplicationRow({ app }: { app: AdminApplication }) {
  const queryClient = useQueryClient();
  const reviewFn = useServerFn(reviewMonetizationApplication);
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);

  const review = useMutation({
    mutationFn: (input: { approve: boolean; reason?: string }) =>
      reviewFn({ data: { id: app.id, approve: input.approve, reason: input.reason } }),
    onSuccess: (result) => {
      toast.success(`Application ${result.status}`);
      setRejecting(false);
      setReason("");
      void queryClient.invalidateQueries({ queryKey: ["monetization-applications"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <li className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-foreground">
            {app.display_name || app.username || "Creator"}{" "}
            <span className="text-[11px] font-normal text-muted-foreground">@{app.username ?? "unknown"}</span>
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Submitted {fmtDate(app.submitted_at)} • requirements v{app.requirements_version}
          </p>
        </div>
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
            app.status === "approved"
              ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-400"
              : app.status === "rejected"
                ? "border-destructive/40 bg-destructive/10 text-destructive"
                : "border-amber-500/30 bg-amber-500/15 text-amber-300"
          }`}
        >
          {app.status}
        </span>
      </div>

      <p className="mt-2 text-[11px] text-muted-foreground">{metricLine(app)}</p>

      {app.status === "pending" ? (
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={review.isPending}
              onClick={() => review.mutate({ approve: true })}
            >
              {review.isPending && !rejecting ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
              )}
              Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={review.isPending}
              onClick={() => setRejecting((value) => !value)}
            >
              <XCircle className="mr-1.5 h-3.5 w-3.5" /> Reject
            </Button>
          </div>
          {rejecting ? (
            <div className="space-y-2">
              <Input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Rejection reason (required, min 5 characters)"
                maxLength={500}
              />
              <Button
                size="sm"
                variant="destructive"
                disabled={review.isPending || reason.trim().length < 5}
                onClick={() => review.mutate({ approve: false, reason: reason.trim() })}
              >
                {review.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
                Confirm rejection
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <p className="mt-2 text-[11px] text-muted-foreground">
          Reviewed {fmtDate(app.reviewed_at)}
          {app.rejection_reason ? ` — reason: ${app.rejection_reason}` : ""}
        </p>
      )}
    </li>
  );
}

export function MonetizationApplications() {
  const [status, setStatus] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const listFn = useServerFn(listMonetizationApplications);

  const query = useQuery({
    queryKey: ["monetization-applications", status],
    queryFn: () => listFn({ data: status === "all" ? {} : { status } }),
    staleTime: 15_000,
  });

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BadgeCheck className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Monetization applications</h2>
        </div>
        <div className="flex items-center gap-1">
          {(["pending", "approved", "rejected", "all"] as const).map((value) => (
            <Button
              key={value}
              size="sm"
              variant={status === value ? "default" : "outline"}
              onClick={() => setStatus(value)}
            >
              {value}
            </Button>
          ))}
          <Button size="sm" variant="ghost" onClick={() => void query.refetch()} disabled={query.isFetching}>
            <RefreshCw className={`h-3.5 w-3.5 ${query.isFetching ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {query.isLoading ? (
        <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" /> Loading applications…
        </div>
      ) : query.isError ? (
        <p className="mt-3 text-[11px] text-destructive">{(query.error as Error).message}</p>
      ) : query.data && query.data.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {query.data.map((app) => (
            <ApplicationRow key={app.id} app={app} />
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-[11px] text-muted-foreground">
          No {status === "all" ? "" : status} applications. Applications appear here only after a creator meets every
          active requirement and submits.
        </p>
      )}
    </section>
  );
}
