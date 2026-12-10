import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useApp } from '@/lib/app-context';
import { canShowAd, safeAdUrl } from '@/lib/ad-rules';

// AdMob is native-only. Never simulate an impression or a rewarded completion in a browser.
export function AdMobBanner({ placement }: { placement: 'Home Feed' | 'Wallet' | 'Chat List' | 'Profile' | 'Search' }) {
  const { appSettings, isVip } = useApp();
  if (!canShowAd(appSettings, isVip, 'banner') || !appSettings?.custom_banner_enabled) return null;
  const photo = safeAdUrl(appSettings.custom_banner_photo);
  const link = safeAdUrl(appSettings.custom_banner_link);
  if (!photo || !link) return null;
  return <a href={link} target="_blank" rel="noopener noreferrer sponsored" aria-label={`Sponsored banner — ${placement}`} className="relative block h-14 overflow-hidden rounded-lg border border-border bg-card"><img src={photo} alt="Sponsored" className="h-full w-full object-contain" onError={e => { e.currentTarget.hidden = true; }} /><span className="absolute left-1 top-1 bg-background/90 px-1 text-[10px] text-muted-foreground">Sponsored</span></a>;
}
export function AdMobInterstitialModal(_props: { open: boolean; onClose: () => void }) {
  // No native SDK in this website: fail open so navigation is never blocked.
  return null;
}
export function AdMobRewardedModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { appSettings, isVip } = useApp();
  if (!open || !canShowAd(appSettings, isVip, 'rewarded')) return null;
  return <div role="dialog" aria-modal="true" aria-labelledby="reward-title" className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-4"><div className="w-full max-w-sm rounded-lg border border-border bg-card p-5"><div className="flex items-center justify-between"><h2 id="reward-title" className="font-bold text-foreground">Watch Ad - Get 50 Coins</h2><Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}><X className="h-4 w-4" /></Button></div><p className="mt-3 text-sm text-muted-foreground">AdMob ads are unavailable on the website. No coins are credited without a verified ad completion.</p><p className="mt-2 text-xs text-muted-foreground">Daily maximum: 10 ads · 500 Coins</p><Button className="mt-4 w-full" onClick={onClose}>Close</Button></div></div>;
}
export function AdMobNativeCard() {
  // Reserved earning-page placement until a native unit and native SDK are available.
  return null;
}
