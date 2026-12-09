import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";
import { CreatorMonetizationDashboard } from "@/components/CreatorMonetizationDashboard";
import { useApp } from "@/lib/app-context";
import { appTitle } from "@/lib/brand";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/monetization")({
  head: () => ({
    meta: [
      { title: appTitle("Creator Monetization") },
      {
        name: "description",
        content:
          "Track your Sidoo creator monetization requirements, referral activity and verified advertising earnings.",
      },
      { property: "og:title", content: appTitle("Creator Monetization") },
      {
        property: "og:description",
        content: "Server-verified creator eligibility, referral activity and verified earnings on Sidoo.",
      },
    ],
  }),
  component: MonetizationPage,
});

function MonetizationPage() {
  const { user, setAuthModalOpen } = useApp();

  useEffect(() => {
    if (!user) setAuthModalOpen(true);
  }, [user, setAuthModalOpen]);

  return (
    <div className="min-h-screen bg-background pb-20">
      <header className="sticky top-0 z-10 border-b border-border bg-background/95 px-4 py-3 backdrop-blur">
        <h1 className="text-base font-semibold text-foreground">Creator Monetization</h1>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-4">
        {user ? (
          <CreatorMonetizationDashboard />
        ) : (
          <div className="rounded-xl border border-border bg-card p-6 text-center">
            <p className="text-sm font-semibold text-foreground">Sign in to view your monetization progress</p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              Your followers, eligible views, likes, referral activity and applications are tied to your account.
            </p>
            <Button className="mt-4" onClick={() => setAuthModalOpen(true)}>
              Sign in
            </Button>
          </div>
        )}
      </main>

      <BottomNav />
      <AuthModal />
    </div>
  );
}
