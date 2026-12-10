import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [{ title: "Privacy Policy — Sidoo" }, { name: "description", content: "What data Sidoo collects, why, and how to delete it." }] }),
  component: Privacy,
});

function Privacy() {
  return <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-16 pt-5 text-sm text-muted-foreground">
    <div className="flex items-center gap-3"><Link to="/settings" aria-label="Back" className="rounded-lg bg-secondary p-2 text-foreground"><ArrowLeft className="h-4 w-4" /></Link><h1 className="text-xl font-extrabold text-foreground">Privacy Policy</h1></div>
    <div className="mt-5 space-y-4 [&_h2]:font-bold [&_h2]:text-foreground">
      <section><h2>What data we collect</h2><ul className="mt-1 list-disc space-y-1 pl-5"><li>Name and username you enter on your profile.</li><li>Email address used to sign in. Passwords are stored encrypted and are never visible to anyone, including Sidoo staff.</li><li>Phone / payment account number only when you request a JazzCash, Easypaisa or Bank withdrawal. Only you and the Sidoo Admin can see it.</li><li>Videos, titles, descriptions, comments and messages you create.</li><li>Basic app activity (views, likes, follows, referrals, coins and earnings) and a device identifier used to stop fake referrals.</li></ul></section>
      <section><h2>Why we collect it</h2><p>Only so the app works: to run your account, show your videos, count progress, pay verified earnings and keep the community safe.</p></section>
      <section><h2>Permissions</h2><p>Sidoo asks for Camera, Gallery and Microphone only when you record or upload a video, and explains why first. Sidoo never asks for Location, Contacts or SMS.</p></section>
      <section><h2>We never sell your data</h2><p>Sidoo never sells or rents user data to anyone. Other users never see your coins history, earnings, withdrawals or payment account numbers.</p></section>
      <section><h2>Ads</h2><p>Sidoo may show ads from Google AdMob, which can use advertising identifiers under Google's own policies.</p></section>
      <section><h2>Deleting your data</h2><p>You can delete your account at any time in Settings → Delete My Account. This permanently removes your account, videos, coins and earnings. You can also send a data delete request from Settings and the Admin will handle it.</p></section>
    </div>
  </div>;
}
