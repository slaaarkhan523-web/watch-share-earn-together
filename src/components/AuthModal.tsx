import { useState } from "react";
import { getStoredReferralCode, storeReferralCode } from "@/lib/referral-client";
import { Mail, Phone, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { useApp } from "@/lib/app-context";
import { MINIMUM_AGE, ageInYears, blockForAge, isAgeBlocked, markAgeChecked } from "@/lib/age-gate";

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen } = useApp();
  const [mode, setMode] = useState<"email" | "phone">("email");
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [referralCode, setReferralCode] = useState(() => (typeof window === "undefined" ? "" : getStoredReferralCode()));
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!authModalOpen) return null;

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusy(true);
    try {
      if (isSignUp) {
        const age = ageInYears(birthDate);
        if (isAgeBlocked() || (age !== null && age < MINIMUM_AGE)) {
          blockForAge();
          throw new Error(`Sorry, you must be ${MINIMUM_AGE} or older to use Sidoo.`);
        }
        if (age === null) throw new Error("Enter your real date of birth.");
        markAgeChecked();
        if (referralCode.trim()) storeReferralCode(referralCode);
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { full_name: fullName.trim() || email.split("@")[0] },
          },
        });
        if (error) throw error;
        if (data.user && data.user.identities?.length === 0) throw new Error("This email is already registered. Please sign in.");
        if (!data.session) {
          const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
          if (signInError) throw signInError;
        }
        toast.success("Account created! Welcome to Sidoo.");
        setAuthModalOpen(false);
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        toast.success("Welcome back to Sidoo!");
        setAuthModalOpen(false);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Authentication failed";
      const lower = msg.toLowerCase();
      toast.error(
        lower.includes("invalid login credentials")
          ? "Wrong email or password. Please try again."
          : lower.includes("already registered") || lower.includes("already exists")
            ? "This email is already registered. Please sign in."
            : msg,
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin,
      extraParams: { prompt: "select_account" },
    });
    if (result.error) {
      toast.error(result.error.message);
      setBusy(false);
      return;
    }
    if (!result.redirected) {
      toast.success("Signed in with Google!");
      setAuthModalOpen(false);
      setBusy(false);
    }
  };

  const handlePhoneSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({ phone: phone.trim() });
      if (error) throw error;
      setOtpSent(true);
      toast.success("OTP sent to your phone!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to send OTP (configure SMS provider in Auth settings)");
    } finally {
      setBusy(false);
    }
  };

  const handlePhoneVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp.trim()) return;
    setBusy(true);
    try {
      const { error } = await supabase.auth.verifyOtp({
        phone: phone.trim(),
        token: otp.trim(),
        type: "sms",
      });
      if (error) throw error;
      toast.success("Phone verified! Welcome to Sidoo.");
      setAuthModalOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid OTP");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/85 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-sm rounded-2xl border border-border bg-card p-6">
        <button
          type="button"
          onClick={() => setAuthModalOpen(false)}
          className="absolute right-4 top-4 text-muted-foreground hover:text-foreground"
        >
          <X className="h-5 w-5" />
        </button>
        <h2 className="text-2xl font-extrabold text-foreground">
          {isSignUp ? "Join Sidoo" : "Sign in to Sidoo"}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Post short videos, follow creators and chat with friends.
        </p>

        <div className="mt-4 flex gap-2">
          <Button
            type="button"
            variant={mode === "email" ? "default" : "secondary"}
            size="sm"
            className="flex-1"
            onClick={() => setMode("email")}
          >
            <Mail className="mr-1.5 h-4 w-4" /> Email
          </Button>
          <Button
            type="button"
            variant={mode === "phone" ? "default" : "secondary"}
            size="sm"
            className="flex-1"
            onClick={() => setMode("phone")}
          >
            <Phone className="mr-1.5 h-4 w-4" /> Phone OTP
          </Button>
        </div>

        {mode === "email" ? (
          <form onSubmit={handleEmailSubmit} className="mt-4 space-y-3">
            {isSignUp && (
              <Input
                placeholder="Display Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            )}
            {isSignUp && (
              <Input
                placeholder="Referral Code (optional)"
                aria-label="Referral Code"
                value={referralCode}
                maxLength={32}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              />
            )}
            {isSignUp && (
              <label className="block space-y-1.5 text-xs font-semibold text-muted-foreground">
                <span>Date of birth (you must be {MINIMUM_AGE} or older)</span>
                <Input
                  type="date"
                  aria-label="Date of birth"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  required
                />
              </label>
            )}
            <Input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              type="password"
              placeholder="Password (min 6 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
            <Button type="submit" disabled={busy} className="bg-sidoo-gradient w-full font-bold text-primary-foreground">
              {busy ? "Please wait..." : isSignUp ? "Create Account" : "Sign In"}
            </Button>
            <button
              type="button"
              onClick={() => setIsSignUp(!isSignUp)}
              className="w-full text-center text-xs text-muted-foreground hover:text-foreground"
            >
              {isSignUp ? "Already have an account? Sign In" : "New to Sidoo? Create Account"}
            </button>
          </form>
        ) : (
          <form onSubmit={otpSent ? handlePhoneVerifyOtp : handlePhoneSendOtp} className="mt-4 space-y-3">
            <Input
              type="tel"
              placeholder="+923001234567"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
            {otpSent && (
              <Input
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                required
              />
            )}
            <Button type="submit" disabled={busy} className="bg-sidoo-gradient w-full font-bold text-primary-foreground">
              {busy ? "Please wait..." : otpSent ? "Verify OTP" : "Send Phone OTP"}
            </Button>
          </form>
        )}

        <div className="my-4 flex items-center gap-2 text-xs text-muted-foreground">
          <div className="h-px flex-1 bg-border" />
          <span>OR</span>
          <div className="h-px flex-1 bg-border" />
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleGoogleSignIn}
          className="flex h-10 w-full items-center justify-center gap-2.5 rounded-lg border border-[#8E918F] bg-[#131314] px-3 text-sm font-medium text-[#E3E3E3] transition-opacity hover:opacity-90"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/>
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/>
            <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/>
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/>
          </svg>
          <span>Continue with Google</span>
        </button>
      </div>
    </div>
  );
}