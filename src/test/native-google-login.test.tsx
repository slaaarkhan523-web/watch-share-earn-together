import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  brokerSignIn: vi.fn().mockResolvedValue({ error: new Error("Cancelled") }),
  setSession: vi.fn().mockResolvedValue({ error: null }),
  signInWithOAuth: vi.fn().mockResolvedValue({ data: { url: "https://accounts.example/start" }, error: null }),
  exchangeCodeForSession: vi.fn().mockResolvedValue({ data: { session: { access_token: "a", refresh_token: "r" } }, error: null }),
  open: vi.fn().mockResolvedValue(undefined),
  close: vi.fn().mockResolvedValue(undefined),
  createClient: vi.fn(),
}));
mocks.createClient.mockImplementation(() => ({ auth: { signInWithOAuth: mocks.signInWithOAuth, exchangeCodeForSession: mocks.exchangeCodeForSession } }));

vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth: mocks.brokerSignIn } } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { setSession: mocks.setSession } } }));
vi.mock("@supabase/supabase-js", () => ({ createClient: mocks.createClient }));
vi.mock("@capacitor/browser", () => ({ Browser: { open: mocks.open, close: mocks.close } }));
vi.mock("@/lib/app-context", () => ({ useApp: () => ({ authModalOpen: true, setAuthModalOpen: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { AuthModal } from "@/components/AuthModal";
import { NATIVE_AUTH_CALLBACK, completeNativeLogin, readNativeAuthCallback } from "@/lib/native-google-login";

type NativeWindow = Window & { Capacitor?: { isNativePlatform: () => boolean } };
afterEach(() => { delete (window as NativeWindow).Capacitor; });

describe("Google sign-in inside the Android app", () => {
  it("reads the code from the callback link and ignores other links", () => {
    expect(readNativeAuthCallback("com.sidoostudio.app://auth/callback?code=abc123")).toEqual({ code: "abc123" });
    expect(readNativeAuthCallback("com.sidoostudio.app://auth/callback?error=access_denied&error_description=Cancelled")).toEqual({ error: "Cancelled" });
    expect(readNativeAuthCallback("https://sidoo.app/?code=abc123")).toBeNull();
  });

  it("opens Google in the phone's browser with the app callback, a code flow and the account chooser", async () => {
    (window as NativeWindow).Capacitor = { isNativePlatform: () => true };
    render(<AuthModal />);
    fireEvent.click(screen.getByRole("button", { name: /^Continue with Google$/ }));
    await waitFor(() => expect(mocks.open).toHaveBeenCalledWith({ url: "https://accounts.example/start" }));
    expect(mocks.createClient.mock.calls[0]?.[2]).toMatchObject({ auth: { flowType: "pkce" } });
    expect(mocks.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: NATIVE_AUTH_CALLBACK, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
    });
    expect(mocks.brokerSignIn).not.toHaveBeenCalled();
  });

  it("trades the code for a session once, hands it to the app's session and closes the browser", async () => {
    const url = "com.sidoostudio.app://auth/callback?code=xyz";
    expect(await completeNativeLogin(url)).toBe(true);
    expect(await completeNativeLogin(url)).toBe(true);
    expect(mocks.exchangeCodeForSession).toHaveBeenCalledTimes(1);
    expect(mocks.exchangeCodeForSession).toHaveBeenCalledWith("xyz");
    expect(mocks.setSession).toHaveBeenCalledWith({ access_token: "a", refresh_token: "r" });
    expect(mocks.close).toHaveBeenCalled();
    expect(await completeNativeLogin("https://sidoo.app/")).toBe(false);
  });

  it("registers the callback link on the main screen and never loads the app from a remote address", () => {
    const root = path.resolve(__dirname, "../..");
    const manifest = readFileSync(path.join(root, "android/app/src/main/AndroidManifest.xml"), "utf8");
    expect(manifest).toMatch(/<data android:scheme="com\.sidoostudio\.app" android:host="auth" android:path="\/callback" \/>/);
    expect(manifest).toContain("android.intent.category.BROWSABLE");
    expect(readFileSync(path.join(root, "capacitor.config.ts"), "utf8")).not.toMatch(/server\s*:/);
  });
});
