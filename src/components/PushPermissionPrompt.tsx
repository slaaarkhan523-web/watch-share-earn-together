import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { answerPushPermission, pushPermissionPending } from "@/lib/onesignal-native";
import { PermissionPrompt } from "@/components/PermissionPrompt";

/** Explains why Sidoo wants notifications before Android shows its own permission dialog. */
export function PushPermissionPrompt() {
  const { user } = useApp();
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(Boolean(user) && pushPermissionPending()); }, [user]);
  if (!open) return null;
  const answer = (allow: boolean) => { answerPushPermission(allow); setOpen(false); };
  return <PermissionPrompt kinds={["notifications"]} onAllow={() => answer(true)} onCancel={() => answer(false)} />;
}
