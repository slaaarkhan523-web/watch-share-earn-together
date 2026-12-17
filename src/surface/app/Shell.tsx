import type { ReactNode } from "react";
import { NotificationPopup } from "@/components/NotificationPopup";
import { PushPermissionPrompt } from "@/components/PushPermissionPrompt";
import { ChatPresence } from "@/components/chat/ChatPresence";
import { AppOpenAd } from "@/components/AppOpenAd";

export function SurfaceShell({ children }: { children: ReactNode }) {
  return (
    <>
      <NotificationPopup />
      <PushPermissionPrompt />
      <ChatPresence />
      <AppOpenAd />
      {children}
    </>
  );
}
