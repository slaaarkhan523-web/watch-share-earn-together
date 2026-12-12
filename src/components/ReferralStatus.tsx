import { referralActivationCountdown } from "@/lib/earning-rules";

export function ReferralStatus({ status, activationAt, fetchedAt }: {
  status: "active" | "inactive";
  activationAt: string;
  fetchedAt: string;
}) {
  const countdown = status === "inactive" ? referralActivationCountdown(activationAt, new Date(fetchedAt)) : null;
  return <div className="text-right">
    <span className={`rounded-full px-2.5 py-0.5 font-bold ${status === "active" ? "bg-sidoo-green/20 text-sidoo-green" : "bg-destructive/20 text-destructive"}`}>{status === "active" ? "Active" : "Inactive"}</span>
    {countdown && <p className="mt-1 text-[11px] text-muted-foreground">{countdown}</p>}
  </div>;
}