import type { ReactNode } from "react";

// The Android app's sign-up has only the standard fields.
export function useSignupCode(): { field: ReactNode; commit: () => void } {
  return { field: null, commit: () => {} };
}

export function captureSignupCode(): void {}

export async function claimSignupCode(_deviceId: string): Promise<void> {}
