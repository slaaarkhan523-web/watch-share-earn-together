import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { checkNativeAppUpdate, openNativeUpdateStore } from "@/lib/native-app-update";

export function NativeUpdateGate({ children }: { children: ReactNode }) {
  const [required, setRequired] = useState(false);
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let mounted = true;
    void checkNativeAppUpdate().then((blocked) => {
      if (mounted) setRequired(blocked);
    });
    return () => { mounted = false; };
  }, []);

  if (!required) return children;

  const openStore = async () => {
    setOpening(true);
    setError(false);
    try {
      await openNativeUpdateStore();
    } catch {
      setError(true);
    } finally {
      setOpening(false);
    }
  };

  // Replace all app content rather than placing a dismissible overlay above it.
  return (
    <main className="fixed inset-0 flex min-h-dvh items-center justify-center overflow-auto bg-background px-6 text-foreground">
      <div className="w-full max-w-sm text-center">
        <h1 className="text-xl font-semibold">Update required, please update the app to continue</h1>
        <Button className="mt-6 w-full" size="lg" disabled={opening} onClick={() => { void openStore(); }}>
          Update now
        </Button>
        {error && <p role="alert" className="mt-4 text-sm text-destructive">Could not open the Play Store. Please try again.</p>}
      </div>
    </main>
  );
}