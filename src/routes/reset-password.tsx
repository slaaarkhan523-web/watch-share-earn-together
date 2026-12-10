import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, LockKeyhole } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "Set New Password — Sidoo" }, { name: "robots", content: "noindex" }] }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setReady(true);
    const { data } = supabase.auth.onAuthStateChange(event => { if (event === "PASSWORD_RECOVERY") setReady(true); });
    return () => data.subscription.unsubscribe();
  }, []);
  async function save(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) { toast.error("Passwords do not match"); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    await supabase.auth.signOut();
    toast.success("Password updated. Please sign in again.");
    await navigate({ to: "/admin/login" });
  }
  return <div className="admin-theme flex min-h-screen items-center justify-center bg-background px-6 text-foreground">
    <section className="w-full max-w-md rounded-lg border border-border bg-card p-7"><LockKeyhole className="mb-6 text-primary" size={28} /><h1 className="text-2xl font-semibold">Set a new password</h1>
      {!ready ? <p className="mt-4 text-sm text-muted-foreground">Open this page from the password reset link in your email.</p> :
      <form onSubmit={e => void save(e)} className="mt-6 space-y-4">
        <Input type="password" autoComplete="new-password" required minLength={8} placeholder="New password" value={password} onChange={e => setPassword(e.target.value)} className="h-12 bg-background" />
        <Input type="password" autoComplete="new-password" required minLength={8} placeholder="Confirm new password" value={confirm} onChange={e => setConfirm(e.target.value)} className="h-12 bg-background" />
        <Button type="submit" disabled={busy} className="h-12 w-full">{busy ? <Loader2 className="animate-spin" /> : "Save new password"}</Button>
      </form>}
    </section>
  </div>;
}
