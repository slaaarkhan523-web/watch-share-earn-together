import { Check, CheckCheck } from "lucide-react";
import { tickState } from "@/lib/chat-rules";

const LABELS = { sent: "Sent", delivered: "Delivered", seen: "Seen" } as const;
export function ChatTicks({ message }: { message: { delivered_at: string | null; read_at: string | null } }) {
  const state = tickState(message);
  const Icon = state === "sent" ? Check : CheckCheck;
  return <Icon role="img" aria-label={LABELS[state]} className={`inline h-4 w-4 shrink-0 ${state === "seen" ? "text-chat-seen" : "opacity-60"}`} />;
}
