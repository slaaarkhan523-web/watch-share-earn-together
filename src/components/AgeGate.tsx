import { useEffect, useState, type FormEvent } from "react";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/app-context";
import { MINIMUM_AGE, ageInYears, blockForAge, consumeAgeChecked, isAgeBlocked } from "@/lib/age-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Every account confirms once that its owner is 13 or older, whichever way it was created. */
export function AgeGate() {
  const { user, profile, refreshProfile, signOut } = useApp();
  const [birthDate, setBirthDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const userId = user?.id;
  const needed = Boolean(userId && profile && profile.id === userId && !profile.age_confirmed_at);

  const confirm = async (id: string) => {
    setBusy(true);
    const { error } = await supabase.from("profiles").update({ age_confirmed_at: new Date().toISOString() }).eq("id", id);
    setBusy(false);
    if (error) { toast.error("Could not save. Please try again."); return; }
    await refreshProfile();
  };

  useEffect(() => {
    if (!needed || !userId) { setBlocked(false); return; }
    if (isAgeBlocked()) { setBlocked(true); return; }
    if (consumeAgeChecked()) void confirm(userId);
  }, [needed, userId]);

  if (!needed || !userId) return null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const age = ageInYears(birthDate);
    if (age === null) { toast.error("Enter your real date of birth."); return; }
    if (age < MINIMUM_AGE) { blockForAge(); setBlocked(true); return; }
    void confirm(userId);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-background/95 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="age-gate-title" className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-5">
        <ShieldCheck className="h-8 w-8 text-primary" />
        {blocked ? (
          <>
            <h2 id="age-gate-title" className="text-lg font-bold text-foreground">Sidoo is for ages {MINIMUM_AGE} and over</h2>
            <p className="text-sm text-muted-foreground">Sorry, you can't use Sidoo yet. Sidoo sirf {MINIMUM_AGE} saal ya us se zyada umar walon ke liye hai.</p>
            <Button className="w-full" onClick={() => void signOut()}>OK</Button>
          </>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <h2 id="age-gate-title" className="text-lg font-bold text-foreground">Confirm your age</h2>
            <p className="text-sm text-muted-foreground">You must be {MINIMUM_AGE} or older to use Sidoo. Enter your date of birth. We only check it — we never save it.</p>
            <label className="block space-y-1.5 text-xs font-semibold text-muted-foreground">
              <span>Date of birth</span>
              <Input type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} required />
            </label>
            <Button type="submit" disabled={busy} className="bg-sidoo-gradient w-full font-bold text-primary-foreground">{busy ? "Please wait..." : "Continue"}</Button>
            <button type="button" className="w-full text-center text-xs text-muted-foreground hover:text-foreground" onClick={() => void signOut()}>Sign out</button>
          </form>
        )}
      </section>
    </div>
  );
}
