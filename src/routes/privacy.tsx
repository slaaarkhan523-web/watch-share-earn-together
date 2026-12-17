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
    <p className="mt-4 text-xs">Effective Date: December 17, 2026</p>
    <div className="mt-4 space-y-4 [&_h2]:font-bold [&_h2]:text-foreground">
      <section><p>Sidoo Studio ("we", "our", or "us") operates the Sidoo mobile application (the "App"). This Privacy Policy explains how we collect, use, and protect your information when you use Sidoo.</p></section>
      <section><h2>1. Information We Collect</h2><ul className="mt-1 list-disc space-y-1 pl-5"><li>Information you provide to us, including your name, email address, profile photo, username, and bio. If you sign in with a phone number or with Google, we receive that phone number, or your Google account name and email. Passwords are stored encrypted and are never visible to anyone, including the Sidoo Team.</li><li>Content you create, including videos you upload, comments, likes, follows, chat messages and chat photos.</li><li>Chat activity: when you were last active in Sidoo, shown in chats as Online or Last seen, and whether a message was delivered or seen.</li><li>Device information, including device model, operating system, app version, and advertising ID, plus a random device identifier used to stop fake accounts.</li><li>Reports and blocks you make, so the Sidoo Team can review them.</li></ul><p className="mt-2">Permissions: Sidoo asks for Camera and Gallery only when you record or choose a video or photo, and for Notifications so you know about new messages, likes and followers. Each time, Sidoo explains why first, and you can say no. Sidoo never asks for Location, Contacts or SMS.</p></section>
      <section><h2>2. How We Use Information</h2><p>We use your information to create and manage your account, show videos, allow likes, comments, follows and chat, improve the App, prevent abuse and fraud, and show advertisements.</p></section>
      <section><h2>3. Advertisements</h2><p>We use Google AdMob to show ads in the App. Google may collect and use advertising ID and device information to show personalized or non-personalized ads, and asks for your consent where the law requires it. You can read more about how Google uses data at <a className={link} href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer">policies.google.com/technologies/ads</a>.</p></section>
      <section><h2>4. Sharing of Information</h2><p>We do not sell your personal data. We may share information with service providers who help us operate the App, such as hosting, analytics, and advertising partners like Google AdMob. We may share information if required by law. Other users never see your email address or phone number.</p><ul className="mt-2 list-disc space-y-1 pl-5"><li>Google AdMob shows ads. See <a className={link} href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google's privacy policy</a>.</li><li>OneSignal delivers push notifications. It receives your device's notification token and your Sidoo user ID. See <a className={link} href="https://onesignal.com/privacy_policy" target="_blank" rel="noopener noreferrer">OneSignal's privacy policy</a>.</li><li>Google sign-in, if you choose it, tells us your Google name and email address.</li><li>Your account, videos and messages are stored with our hosting provider, Lovable. See <a className={link} href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer">Lovable's privacy policy</a>.</li></ul></section>
      <PrivacyExtra />
      <section><h2>5. Data Retention and Deletion</h2><p>We keep your information while your account is active. You can delete your account from App Settings: Settings → Delete My Account. You can also send a data delete request from Settings, or request deletion of your account and data by emailing us at <a className={link} href="mailto:sidoostudio@gmail.com">sidoostudio@gmail.com</a>. After deletion, your profile, videos, and personal data will be removed, except data we must keep for legal reasons.</p></section>
      <section><h2>6. Children's Privacy</h2><p>Sidoo is not intended for children under 13 years of age. We do not knowingly collect personal information from children under 13. We ask for your date of birth once to check this; it is checked on your device and is not saved. If you believe a child has provided us information, contact us and we will delete it.</p></section>
      <section><h2>7. Security</h2><p>We use reasonable security measures to protect your information. No method of transmission over the internet is 100% secure.</p></section>
      <section><h2>8. Your Rights</h2><p>You can access, update, or delete your profile information in the App. You can contact us to request access to or deletion of your personal data.</p></section>
      <section><h2>9. Changes to This Policy</h2><p>We may update this Privacy Policy from time to time. We will post the new policy on this page with a new effective date.</p></section>
      <section><h2>10. Contact Us</h2><p>If you have any questions about this Privacy Policy, contact us at:</p><p className="mt-1">Sidoo Studio<br />Email: <a className={link} href="mailto:sidoostudio@gmail.com">sidoostudio@gmail.com</a></p></section>
    </div>
  </div>;
}
