import { Bell, Camera, Image, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";

export type PermissionKind = "camera" | "gallery" | "photos" | "mic" | "notifications";
export const PERMISSION_REASONS: Record<PermissionKind, { ur: string; en: string }> = {
  camera: { ur: "Sidoo ko Camera is liye chahiye taake ap video bana saken.", en: "Sidoo needs the Camera so you can record videos." },
  gallery: { ur: "Sidoo ko Gallery is liye chahiye taake ap apni video upload kar saken.", en: "Sidoo needs your Gallery so you can choose a video to upload." },
  photos: { ur: "Sidoo ko Gallery is liye chahiye taake ap chat mein photo bhej saken.", en: "Sidoo needs your Gallery so you can choose a photo to send in chat." },
  notifications: { ur: "Sidoo ko Notifications is liye chahiye taake apko naye messages, likes aur followers ka pata chal sake.", en: "Sidoo needs Notifications so you know about new messages, likes and followers." },
  mic: { ur: "Sidoo ko Mic is liye chahiye taake apki video mein awaz record ho sake.", en: "Sidoo needs the Microphone so your video can record sound." },
};
const icons = { camera: Camera, gallery: Image, photos: Image, mic: Mic, notifications: Bell };

export function PermissionPrompt({ kinds, onAllow, onCancel }: { kinds: PermissionKind[]; onAllow: () => void; onCancel: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4">
    <section role="dialog" aria-modal="true" aria-labelledby="perm-title" className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-5">
      <h2 id="perm-title" className="text-lg font-bold">Permission / Ijazat</h2>
      {kinds.map(k => { const Icon = icons[k]; return <div key={k} className="flex gap-3"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div className="text-sm"><p className="font-semibold">{PERMISSION_REASONS[k].ur}</p><p className="text-muted-foreground">{PERMISSION_REASONS[k].en}</p></div></div>; })}
      <p className="text-xs text-muted-foreground">Sidoo never asks for Location, Contacts or SMS.</p>
      <div className="flex gap-2"><Button variant="secondary" className="flex-1" onClick={onCancel}>Not now</Button><Button className="flex-1" onClick={onAllow}>Allow / Ijazat dein</Button></div>
    </section>
  </div>;
}
