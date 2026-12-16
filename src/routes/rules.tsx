import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { AD_REVENUE_RULES, EARNING_UNLOCK_REQUIREMENTS, MIN_WITHDRAW_USD, REFERRAL_RULES, usdToPkr } from "@/lib/earning-rules";

const TITLE = "Earning Rules — Sidoo";
const DESCRIPTION = "How Sidoo creators unlock earning, how verified ad views turn into cash, and how withdrawals work.";

export const Route = createFileRoute("/rules")({
  head: () => ({ meta: [
    { title: TITLE }, { name: "description", content: DESCRIPTION },
    { property: "og:title", content: TITLE }, { property: "og:description", content: DESCRIPTION },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: RulesPage,
});

function RulesPage() {
  // The team can change the unlock targets; the built-in numbers are only a fallback.
  const targets = useQuery({
    queryKey: ["earning-requirements"],
    queryFn: async () => {
      const { data } = await supabase.from("earning_requirements").select("min_followers, min_likes, min_views, min_referrals").eq("id", 1).maybeSingle();
      return data;
    },
  });
  const t = {
    followers: targets.data?.min_followers ?? EARNING_UNLOCK_REQUIREMENTS.followers,
    likes: targets.data?.min_likes ?? EARNING_UNLOCK_REQUIREMENTS.likes,
    views: targets.data?.min_views ?? EARNING_UNLOCK_REQUIREMENTS.views,
    referrals: targets.data?.min_referrals ?? EARNING_UNLOCK_REQUIREMENTS.activeReferrals,
  };
  const targetCards = [
    { label: "Followers", value: t.followers },
    { label: "Likes", value: t.likes },
    { label: "Video views", value: t.views },
    { label: "Active referrals", value: t.referrals },
  ];
  return <div className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 text-sm text-muted-foreground">
    <h1 className="text-2xl font-extrabold text-foreground">Earning Rules</h1>
    <p className="mt-2">These rules apply to every Sidoo creator. Check your own progress on the <Link to="/" className="font-semibold text-primary underline">Earning Dashboard</Link>.</p>
    <div className="mt-6 space-y-6 [&_h2]:text-base [&_h2]:font-bold [&_h2]:text-foreground [&_li]:mt-1 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
      <section>
        <h2>1. Unlock earning</h2>
        <p className="mt-1">Earning starts locked. It unlocks when your account reaches all four targets:</p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {targetCards.map((card) => <div key={card.label} className="rounded-xl border border-border bg-card p-3"><p className="text-lg font-extrabold text-foreground">{card.value.toLocaleString()}</p><p className="text-xs">{card.label}</p></div>)}
        </div>
        <ul><li>Video views count toward unlocking only. They are not paid.</li><li>Before unlock, cash earning is $0.</li></ul>
      </section>
      <section>
        <h2>2. How cash is earned</h2>
        <ul>
          <li>Cash comes only from verified ad views on your own videos.</li>
          <li>An ad view counts when it is watched for at least {AD_REVENUE_RULES.minimumWatchSeconds} seconds or completed. Skipped, fake and self views earn nothing.</li>
          <li>By default, every {AD_REVENUE_RULES.eligibleViewsPerDollar.toLocaleString()} eligible ad views produce $1 in total, shared {AD_REVENUE_RULES.creatorSharePercent}% to the creator and {AD_REVENUE_RULES.adminSharePercent}% to Sidoo. Rates can change for future ad views; past earnings never change.</li>
          <li>Earning only runs while Sidoo has earning switched on, and can be paused for an account that breaks the rules.</li>
        </ul>
      </section>
      <section>
        <h2>3. Referrals</h2>
        <ul>
          <li>A friend who joins with your invite code becomes an active referral automatically {REFERRAL_RULES.activationDelayHours} hours after joining.</li>
          <li>A referral who does not open Sidoo for {REFERRAL_RULES.inactiveAfterDays} days in a row becomes inactive until they return.</li>
          <li>Self referrals, fake accounts and referrals from the same phone count as zero.</li>
        </ul>
      </section>
      <section>
        <h2>4. Withdrawals</h2>
        <ul>
          <li>Minimum withdrawal is ${MIN_WITHDRAW_USD} (Rs. {usdToPkr(MIN_WITHDRAW_USD)}).</li>
          <li>Paid by JazzCash, Easypaisa or bank transfer.</li>
          <li>Every request is reviewed and approved by the Sidoo Team. If a request is rejected, the amount returns to your balance.</li>
        </ul>
      </section>
      <section>
        <h2>5. Coins are not cash</h2>
        <p className="mt-1">Coins in the Sidoo app are only for boosts and in-app use. They are never cash and can never be withdrawn or converted.</p>
      </section>
    </div>
  </div>;
}
