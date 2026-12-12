import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { HelpCentre } from "@/components/HelpCentre";

export const Route = createFileRoute("/help")({
  head: () => ({
    meta: [
      { title: "Help Centre — Sidoo" },
      { name: "description", content: "Answers to common Sidoo questions about coins, withdrawals, passwords, uploads and inviting friends." },
      { property: "og:title", content: "Help Centre — Sidoo" },
      { property: "og:description", content: "Answers to common Sidoo questions about coins, withdrawals, passwords, uploads and inviting friends." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Help,
});

function Help() {
  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      <div className="flex items-center gap-3">
        <Link to="/settings" aria-label="Back" className="rounded-lg bg-secondary p-2 text-foreground">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-xl font-extrabold text-foreground">Help Centre</h1>
      </div>
      <HelpCentre />
    </div>
  );
}
