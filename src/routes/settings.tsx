import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight, Globe, LogOut, Trash2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { deleteMyAccount } from "@/lib/account.functions";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BottomNav } from "@/components/BottomNav";
import { shareSidoo } from "@/lib/sidoo-share";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings — Sidoo" },
      { name: "description", content: "Edit your Sidoo profile, switch between English and Urdu, and manage your account." },
      { property: "og:title", content: "Settings — Sidoo" },
      { property: "og:description", content: "Edit your Sidoo profile, switch between English and Urdu, and manage your account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { user, profile, language, setLanguage, refreshProfile, signOut } = useApp();
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deleteFn = useServerFn(deleteMyAccount);

  const requestDataDelete = async () => {
    if (!user) return;
    const { error } = await supabase.from("data_delete_requests").insert({ user_id: user.id });
    if (error) toast.error("Could not send request"); else toast.success("Data delete request sent to Sidoo Admin.");
  };
  const handleDelete = async () => {
    setDeleting(true);
    try { await deleteFn(); await signOut(); toast.success("Your account has been deleted."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not delete account"); }
    finally { setDeleting(false); setConfirmDelete(false); }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: displayName.trim(), bio: bio.trim() })
      .eq("id", user.id);
    setSaving(false);
    if (error) toast.error(error.message);
    else {
      await refreshProfile();
      toast.success("Profile updated!");
    }
  };

  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background px-4 pb-24 pt-5">
      <div className="flex items-center gap-3">
        <Link to="/profile" className="rounded-lg bg-secondary p-2 text-foreground">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <h1 className="text-xl font-extrabold text-foreground">Settings</h1>
      </div>

      <div className="mt-5 rounded-2xl border border-border bg-card p-4">
        <div className="flex items-center gap-2 text-sm font-bold text-foreground">
          <Globe className="h-4 w-4 text-primary" />
          <span>Language / زبان</span>
        </div>
        <div className="mt-3 flex gap-2">
          <Button
            type="button"
            variant={language === "en" ? "default" : "secondary"}
            className="flex-1"
            onClick={() => void setLanguage("en")}
          >
            English
          </Button>
          <Button
            type="button"
            variant={language === "ur" ? "default" : "secondary"}
            className="flex-1"
            onClick={() => void setLanguage("ur")}
          >
            اردو (Urdu)
          </Button>
        </div>
      </div>

      {user && (
        <form onSubmit={handleSave} className="mt-4 space-y-3 rounded-2xl border border-border bg-card p-4">
          <h2 className="text-sm font-bold text-foreground">Edit Profile</h2>
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Display Name" />
          <Textarea value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Your bio..." rows={3} />
          <Button type="submit" disabled={saving} className="bg-sidoo-gradient w-full text-primary-foreground">
            {saving ? "Saving..." : "Save Profile"}
          </Button>
        </form>
      )}

      <div className="mt-4 divide-y divide-border rounded-2xl border border-border bg-card">
        <button type="button" disabled={Boolean(user && !profile)} className="flex w-full items-center justify-between p-4 text-sm font-bold text-foreground disabled:opacity-50" onClick={() => { void shareSidoo(profile?.referral_code ?? undefined).then(result => { if (result !== "cancelled") toast.success(result === "copied" ? "Sidoo invite copied" : "Sidoo invite shared"); }).catch(error => toast.error(error instanceof Error ? error.message : "Could not share invite")); }}>Invite Friends<ChevronRight className="h-4 w-4 text-muted-foreground" /></button>
        <Link to="/help" className="flex items-center justify-between p-4 text-sm font-bold text-foreground">Help Centre<ChevronRight className="h-4 w-4 text-muted-foreground" /></Link>
        <Link to="/privacy" className="flex items-center justify-between p-4 text-sm font-bold text-foreground">Privacy Policy<ChevronRight className="h-4 w-4 text-muted-foreground" /></Link>
        <Link to="/terms" className="flex items-center justify-between p-4 text-sm font-bold text-foreground">Terms of Service<ChevronRight className="h-4 w-4 text-muted-foreground" /></Link>
      </div>

      {user && (
        <Button variant="destructive" className="mt-4 w-full" onClick={() => void signOut()}>
          <LogOut className="mr-2 h-4 w-4" /> Sign Out
        </Button>
      )}
      {user && (
        <div className="mt-4 space-y-2 rounded-2xl border border-destructive/40 bg-card p-4">
          <Button variant="outline" className="w-full" onClick={() => void requestDataDelete()}>Request Data Delete</Button>
          <Button variant="destructive" className="w-full" onClick={() => setConfirmDelete(true)}><Trash2 className="mr-2 h-4 w-4" /> Delete My Account</Button>
        </div>
      )}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4">
          <section role="alertdialog" aria-modal="true" aria-labelledby="delete-title" className="w-full max-w-sm space-y-4 rounded-2xl border border-destructive/50 bg-card p-5">
            <h2 id="delete-title" className="text-lg font-bold text-destructive">Delete My Account</h2>
            <p className="text-sm font-semibold text-foreground">Apka Account + Videos + Coins + Earning sab delete ho jayega.</p>
            <p className="text-xs text-muted-foreground">Your account, videos, coins and earnings will be permanently deleted. This cannot be undone.</p>
            <div className="flex gap-2"><Button variant="secondary" className="flex-1" disabled={deleting} onClick={() => setConfirmDelete(false)}>Cancel</Button><Button variant="destructive" className="flex-1" disabled={deleting} onClick={() => void handleDelete()}>{deleting ? "Deleting..." : "Confirm Delete"}</Button></div>
          </section>
        </div>
      )}
      <BottomNav />
    </div>
  );
}