import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { LEGAL_BACK } from "@surface/config";

const TITLE = "Delete Your Sidoo Account — Sidoo";
const DESCRIPTION = "How to delete your Sidoo account and data from the app or by email.";
const link = "text-primary underline";

export const Route = createFileRoute("/delete-account")({
  head: () => ({ meta: [
    { title: TITLE }, { name: "description", content: DESCRIPTION },
    { property: "og:title", content: TITLE }, { property: "og:description", content: DESCRIPTION },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: DeleteAccount,
});

function DeleteAccount() {
  return <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-16 pt-5 text-sm text-muted-foreground">
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
      <Link to={LEGAL_BACK} aria-label="Back" className="rounded-lg bg-secondary p-2 text-foreground"><ArrowLeft className="h-4 w-4" /></Link>
      <h1 className="text-xl font-extrabold text-foreground">Delete Your Sidoo Account</h1>
    </div>
    <p className="mt-4 font-semibold text-foreground">Sidoo Studio</p>
    <p className="mt-4">You can delete your Sidoo account and your data at any time.</p>

    <section className="mt-6">
      <h2 className="font-bold text-foreground">Option 1: Delete from the App</h2>
      <p className="mt-1">Open Sidoo app, go to Profile &gt; Settings &gt; Delete Account, and confirm.</p>
    </section>

    <section className="mt-6">
      <h2 className="font-bold text-foreground">Option 2: Delete by Email</h2>
      <p className="mt-1">Send an email to <a className={link} href="mailto:sidoostudio@gmail.com?subject=Delete%20My%20Sidoo%20Account">sidoostudio@gmail.com</a> from your registered email address with subject "Delete My Sidoo Account". Write your username in the email.</p>
    </section>

    <section className="mt-6">
      <h2 className="font-bold text-foreground">What data will be deleted?</h2>
      <p className="mt-1">Your profile, name, email, profile photo, uploaded videos, comments, likes, follows, and chat messages will be deleted.</p>
    </section>

    <section className="mt-6">
      <h2 className="font-bold text-foreground">How long does it take?</h2>
      <p className="mt-1">We will delete your account and data within 30 days of your request. Some data may be kept for legal and security reasons as required by law.</p>
    </section>

    <p className="mt-6">If you only want some data deleted, email us at <a className={link} href="mailto:sidoostudio@gmail.com">sidoostudio@gmail.com</a> and tell us what to delete.</p>
    <p className="mt-6">Contact: <a className={link} href="mailto:sidoostudio@gmail.com">sidoostudio@gmail.com</a></p>
  </div>;
}
