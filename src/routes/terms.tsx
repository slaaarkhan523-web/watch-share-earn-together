import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [{ title: "Terms of Service — Sidoo" }, { name: "description", content: "Rules for using Sidoo, coins, boosts and earnings." }] }),
  component: Terms,
});

function Terms() {
  return <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-16 pt-5 text-sm text-muted-foreground">
    <div className="flex items-center gap-3"><Link to="/settings" aria-label="Back" className="rounded-lg bg-secondary p-2 text-foreground"><ArrowLeft className="h-4 w-4" /></Link><h1 className="text-xl font-extrabold text-foreground">Terms of Service</h1></div>
    <div className="mt-5 space-y-4 [&_h2]:font-bold [&_h2]:text-foreground">
      <section><h2>Your account</h2><p>Keep your password private. You are responsible for what you post. One person, one account; fake or self referrals and fake ad views are not counted.</p></section>
      <section><h2>Content rules</h2><p>Do not upload illegal, violent, sexual, hateful or copyrighted content. Use Report and Block to keep yourself safe. The Admin can remove content and block accounts that break the rules.</p></section>
      <section><h2>Coins and boosts</h2><p>Coins are for in-app use only, like boosts. Coins are never cash and can never be withdrawn or converted.</p></section>
      <section><h2>Earnings and withdrawals</h2><p>Cash comes only from verified ad views on your own videos after earning unlocks, and only while the Admin has earning turned on. Minimum withdrawal is $2. Every withdrawal needs Admin approval.</p></section>
      <section><h2>Your data</h2><p>See the <Link to="/privacy" className="text-primary underline">Privacy Policy</Link>. We never sell user data, and you can delete your account at any time.</p></section>
    </div>
  </div>;
}
