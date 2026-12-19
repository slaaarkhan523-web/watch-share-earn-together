import { useEffect, useRef } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useApp } from "@/lib/app-context";
import { registerNativeAuthCallback } from "@/lib/native-google-login";

/** Android app only: finishes Google sign-in when the phone's browser hands the app its callback link. */
export function NativeAuthCallback() {
  const navigate = useNavigate();
  const { setAuthModalOpen } = useApp();
  const latest = useRef({ navigate, setAuthModalOpen });
  latest.current = { navigate, setAuthModalOpen };

  useEffect(() => {
    registerNativeAuthCallback((error) => {
      if (error) { toast.error(error.message); return; }
      latest.current.setAuthModalOpen(false);
      toast.success("Signed in with Google!");
      void latest.current.navigate({ to: "/", replace: true });
    });
  }, []);
  return null;
}
