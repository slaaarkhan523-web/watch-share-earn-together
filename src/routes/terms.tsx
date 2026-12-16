import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { LEGAL_BACK } from "@surface/config";
import { TermsExtra } from "@surface/legal";

const TITLE = "Terms of Service — Sidoo";
const DESCRIPTION = "Rules for using Sidoo: your account, what you may post, coins and boosts, and safety.";

export const Route = createFileRoute("/terms")({
  head: () => ({ meta: [
    { title: TITLE }, { name: "description", content: DESCRIPTION },
    { property: "og:title", content: TITLE }, { property: "og:description", content: DESCRIPTION },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Terms,
});

function Terms() {
  return <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-16 pt-5 text-sm text-muted-foreground">
    <div className="flex items-center gap-3"><Link to={LEGAL_BACK} aria-label="Back" className="rounded-lg bg-secondary p-2 text-foreground"><ArrowLeft className="h-4 w-4" /></Link><h1 className="text-xl font-extrabold text-foreground">Terms of Service</h1></div>
    <div className="mt-5 space-y-4 [&_h2]:font-bold [&_h2]:text-foreground">
      <section><h2>Your account</h2><p>You must be 13 or older to use Sidoo. Keep your password private. You are responsible for what you post. One person, one account.</p></section>
      <section><h2>Content rules</h2><p>Only post videos and sound that you made yourself or have permission to use. Do not upload illegal, violent, sexual, hateful or copyrighted content, including other people's music, logos or brand names. Use Report and Block to keep yourself safe. The Sidoo Team reviews reports and can remove content and block accounts that break the rules.</p></section>
      <section><h2>Coins and boosts</h2><p>Coins are only for use inside Sidoo, like boosts. They have no real-world value and cannot be exchanged, transferred or redeemed. Coins spent on a boost are not returned if you cancel it.</p></section>
      <TermsExtra />
      <section><h2>Your data</h2><p>See the <Link to="/privacy" className="text-primary underline">Privacy Policy</Link>. We never sell user data, and you can delete your account at any time.</p></section>
    </div>
  </div>;
}
