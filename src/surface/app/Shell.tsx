import type { ReactNode } from "react";
import { NotificationPopup } from "@/components/NotificationPopup";
import { PushPermissionPrompt } from "@/components/PushPermissionPrompt";

export function SurfaceShell({ children }: { children: ReactNode }) {
  return (
    <>
      <NotificationPopup />
      <PushPermissionPrompt />
      {children}
    </>
  );
}
