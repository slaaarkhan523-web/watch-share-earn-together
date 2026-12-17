import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { LEGAL_BACK } from "@surface/config";
import { PrivacyExtra } from "@surface/legal";

const TITLE = "Privacy Policy — Sidoo";
const DESCRIPTION = "What data Sidoo collects, why, which permissions it asks for, and how to delete your account.";

export const Route = createFileRoute("/privacy")({
  head: () => ({ meta: [
    { title: TITLE }, { name: "description", content: DESCRIPTION },
    { property: "og:title", content: TITLE }, { property: "og:description", content: DESCRIPTION },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Privacy,
});

const link = "text-primary underline";

function Privacy() {
  return <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-16 pt-5 text-sm text-muted-foreground">
    <div className="flex items-center gap-3"><Link to={LEGAL_BACK} aria-label="Back" className="rounded-lg bg-secondary p-2 text-foreground"><ArrowLeft className="h-4 w-4" /></Link><h1 className="text-xl font-extrabold text-foreground">Privacy Policy</h1></div>
    <div className="mt-5 space-y-4 [&_h2]:font-bold [&_h2]:text-foreground">
      <section><h2>What data we collect</h2><ul className="mt-1 list-disc space-y-1 pl-5"><li>Name and username you enter on your profile.</li><li>The email address or phone number you sign in with, or your Google account name and email if you choose Continue with Google. Passwords are stored encrypted and are never visible to anyone, including the Sidoo Team.</li><li>Videos, titles, descriptions, comments, messages and chat photos you create.</li><li>When you were last active in Sidoo, shown in chats as Online or Last seen, and whether a message was delivered or seen.</li><li>Basic app activity (views, likes, follows and invite codes) and a random device identifier used to stop fake invites.</li><li>Reports and blocks you make, so the Sidoo Team can review them.</li></ul></section>
      <section><h2>Age</h2><p>Sidoo is only for people aged 13 and over. We ask for your date of birth once to check this. It is checked on your device and is not saved.</p></section>
      <section><h2>Why we collect it</h2><p>Only so Sidoo works: to run your account, show your videos, deliver your messages, count likes and follows, and keep the community safe.</p></section>
      <section><h2>Permissions</h2><p>Sidoo asks for Camera and Gallery only when you record or choose a video, and for Notifications so you know about new messages, likes and followers. Each time, Sidoo explains why first, and you can say no. Sidoo never asks for Location, Contacts or SMS.</p></section>
      <section><h2>Services that help run Sidoo</h2><ul className="mt-1 list-disc space-y-1 pl-5"><li>Google AdMob shows ads in the app and can use your device's advertising ID. It asks for your consent where the law requires it. See <a className={link} href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google's privacy policy</a>.</li><li>OneSignal delivers push notifications. It receives your device's notification token and your Sidoo user ID. See <a className={link} href="https://onesignal.com/privacy_policy" target="_blank" rel="noopener noreferrer">OneSignal's privacy policy</a>.</li><li>Google sign-in, if you choose it, tells us your Google name and email address.</li><li>Your account, videos and messages are stored with our hosting provider, Lovable. See <a className={link} href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer">Lovable's privacy policy</a>.</li></ul></section>
      <PrivacyExtra />
      <section><h2>We never sell your data</h2><p>Sidoo never sells or rents user data to anyone. Other users never see your email address or phone number.</p></section>
      <section><h2>Deleting your data</h2><p>You can delete your account at any time in the Sidoo app: Settings → Delete My Account. This permanently removes your account, videos and messages, and everything else kept for it. You can also send a data delete request from Settings, or email <a className={link} href="mailto:sidoostudio@gmail.com">sidoostudio@gmail.com</a> from the email address of your account.</p></section>
      <section><h2>Contact</h2><p>Questions about this policy: <a className={link} href="mailto:sidoostudio@gmail.com">sidoostudio@gmail.com</a>.</p></section>
    </div>
  </div>;
}
