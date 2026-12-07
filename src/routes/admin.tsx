import { createFileRoute } from "@tanstack/react-router";
import { AdminPanel } from "@/components/admin/AdminPanel";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Console — Sidoo" },
      { name: "description", content: "Secure Sidoo administration for users, videos, withdrawals, reports, remote configuration, and sub-admin permissions." },
      { property: "og:title", content: "Admin Console — Sidoo" },
      { property: "og:description", content: "Secure Sidoo administration for users, videos, withdrawals, reports, remote configuration, and sub-admin permissions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPanel,
});
