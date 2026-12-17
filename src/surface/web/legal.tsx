// Sections that apply only to the website: Coins, creator earnings, withdrawals and website visits.
export function PrivacyExtra() {
  return <>
    <section><h2>On the Sidoo website</h2><p>This policy also covers the Sidoo website (sidoo.app). The sections below, up to section 5, apply only to the website.</p></section>
    <section><h2>Coins</h2><p>We keep your Coins balance, your daily streak claims and the boosts you buy. Other users never see your Coins history. Deleting your account also removes your Coins.</p></section>
    <section><h2>Creator earnings and withdrawals</h2><p>If you use the Earning Dashboard we keep your earning progress, verified ad views and withdrawal history. When you request a JazzCash, Easypaisa or Bank withdrawal we collect the account number and account title you enter. Only you and the Sidoo Team can see them; other users never see your earnings, withdrawals or payment details.</p></section>
    <section><h2>Referral codes</h2><p>If you join with a referral code, or others join with yours, we keep that link between the accounts and use the device identifier to stop fake referrals.</p></section>
    <section><h2>Website visit statistics</h2><p>This website uses Lovable's visitor analytics. It uses no cookies, stores nothing on your device, doesn't keep IP addresses and doesn't identify visitors. Lovable collects this data for us. <a href="https://lovable.dev/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline">Lovable's privacy policy</a> explains how it handles it.</p><p className="mt-2">It records the pages visited, where visitors came from, their country, browser, operating system and device type, how long they stay, how fast pages load, errors, and which buttons and links are clicked. Detailed data is kept for 90 days and daily summaries for a year.</p><p className="mt-2">We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal. We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and doesn't identify you.</p></section>
    <section><h2>Cookies and browser storage</h2><p>Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days. When you sign in, your browser's own storage keeps you signed in until you sign out.</p></section>
  </>;
}

export function TermsExtra() {
  return <>
    <section><h2>Coins and boosts</h2><p>Coins are only for boosts on Sidoo and are used on this website. They have no real-world value and cannot be exchanged, transferred or redeemed. Coins spent on a boost are not returned if you cancel it.</p></section>
    <section><h2>Earnings and withdrawals</h2><p>Cash comes only from verified ad views on your own videos after earning unlocks, and only while the Sidoo Team has earning turned on. Coins are never cash and can never be withdrawn or converted. Minimum withdrawal is $2. Every withdrawal needs approval. Fake or self referrals and fake ad views are not counted. See the Earning Rules page for the full rules.</p></section>
  </>;
}
