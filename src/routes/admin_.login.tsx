import { useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Film, Loader2, LockKeyhole, Shield, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAdminAccess } from "@/lib/admin.functions";
import { ADMIN_EMAIL, isAdminEmail } from "@/lib/admin-rules";

export const Route = createFileRoute("/admin_/login")({
  head: () => ({ meta: [{ title: "Admin Login — Sidoo" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: AdminLogin,
});

function AdminLogin() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const accessFn = useServerFn(getAdminAccess);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function login(e: FormEvent) {
    e.preventDefault(); setError("");
    if (!isAdminEmail(email)) { setError("This account cannot sign in to the admin panel."); return; }
    setBusy(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (signInError) { setError("Email or password is incorrect."); return; }
      const access = await accessFn().catch(() => null);
      if (!access?.mainAdmin) { await supabase.auth.signOut(); setError("This account cannot sign in to the admin panel."); return; }
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      await navigate({ to: "/admin" });
    } finally { setBusy(false); }
  }

  async function forgot() {
    setBusy(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(ADMIN_EMAIL, { redirectTo: `${window.location.origin}/reset-password` });
    setBusy(false);
    if (resetError) toast.error("Could not send the reset email. Try again shortly.");
    else toast.success("Password reset link sent to the admin email.");
  }

  return <div className="admin-theme min-h-screen bg-background text-foreground">
    <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-7"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Film size={23} /></div><span className="font-display text-2xl font-bold">Sidoo<span className="text-primary">.</span></span></div><span className="flex items-center gap-2 text-xs text-muted-foreground"><Shield size={14} /> Secure access</span></header>
    <main className="mx-auto flex max-w-md px-6 py-12 md:py-24">
      <section className="w-full rounded-lg border border-border bg-card p-7 md:p-9"><LockKeyhole className="mb-6 text-primary" size={28} /><h1 className="text-2xl font-semibold">Admin Login</h1><p className="mt-2 text-sm text-muted-foreground">Owner account only.</p>
        <form onSubmit={e => void login(e)} className="mt-7 space-y-5">
          <label className="block space-y-2 text-sm"><span>Email address</span><Input type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} className="h-12 bg-background" /></label>
          <label className="block space-y-2 text-sm"><span>Password</span><Input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} className="h-12 bg-background" /></label>
          {error && <p role="alert" className="text-sm text-primary">{error}</p>}
          <Button type="submit" disabled={busy} className="h-12 w-full">{busy ? <Loader2 className="animate-spin" /> : <>Sign in <ArrowRight size={17} /></>}</Button>
        </form>
        <Button variant="link" disabled={busy} className="mt-3 h-auto px-0 text-primary" onClick={() => void forgot()}>Forgot Password?</Button>
        <p className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck size={14} /> Password-protected</p>
      </section>
    </main>
  </div>;
}
