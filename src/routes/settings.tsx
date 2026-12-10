import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Globe, LogOut } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BottomNav } from "@/components/BottomNav";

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

      <div className="mt-4 space-y-2 rounded-2xl border border-border bg-card p-4 text-xs text-muted-foreground">
        <p className="font-bold text-foreground">Privacy Policy & Terms</p>
        <p>
          Cash earnings come only from verified ad views on your own videos after unlocking. Coins are for in-app use only and cannot be converted or withdrawn. Cash withdrawals require Admin approval.
        </p>
      </div>

      {user && (
        <Button variant="destructive" className="mt-4 w-full" onClick={() => void signOut()}>
          <LogOut className="mr-2 h-4 w-4" /> Sign Out
        </Button>
      )}
      <BottomNav />
    </div>
  );
}