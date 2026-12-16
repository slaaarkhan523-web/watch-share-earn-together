import { createFileRoute, redirect } from "@tanstack/react-router";

// The Wallet became the website's Earning Dashboard at "/"; old links keep working.
export const Route = createFileRoute("/wallet")({
  beforeLoad: () => {
    throw redirect({ to: "/", statusCode: 301 });
  },
});
