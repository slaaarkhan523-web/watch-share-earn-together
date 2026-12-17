import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { markDelivered, touchPresence } from "@/lib/chat-client";
import { ONLINE_BEAT_MS, onlineTopic } from "@/lib/chat-rules";

/** While the app is open: shows the person as online, keeps their last-seen time fresh and marks incoming messages delivered. */
export function ChatPresence() {
  const { user } = useApp();
  const me = user?.id;
  useEffect(() => {
    if (!me) return;
    let joined = false;
    const online = supabase.channel(onlineTopic(me), { config: { private: true } });
    const show = () => { if (joined && document.visibilityState === "visible") void online.track({ at: Date.now() }); };
    online.subscribe((status) => { joined = status === "SUBSCRIBED"; show(); });

    let pending: number | undefined;
    const deliver = () => { window.clearTimeout(pending); pending = window.setTimeout(() => void markDelivered(), 400); };
    const inbox = supabase
      .channel(`chat-inbox-${me}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `recipient_id=eq.${me}` }, deliver)
      // Also on (re)connect: messages that arrived while not listening are not replayed.
      .subscribe((status) => { if (status === "SUBSCRIBED") deliver(); });

    const beat = () => { if (document.visibilityState === "visible") void touchPresence(); };
    const onVisibility = () => {
      void touchPresence();
      if (document.visibilityState === "visible") { show(); deliver(); } else void online.untrack();
    };
    beat(); deliver();
    const timer = window.setInterval(beat, ONLINE_BEAT_MS);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer); window.clearTimeout(pending);
      document.removeEventListener("visibilitychange", onVisibility);
      void touchPresence();
      void supabase.removeChannel(online); void supabase.removeChannel(inbox);
    };
  }, [me]);
  return null;
}
