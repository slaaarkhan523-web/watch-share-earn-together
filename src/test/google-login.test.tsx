import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthModal } from "@/components/AuthModal";

const { signInWithOAuth } = vi.hoisted(() => ({
  signInWithOAuth: vi.fn().mockResolvedValue({ error: new Error("Cancelled") }),
}));

vi.mock("@/integrations/lovable/index", () => ({ lovable: { auth: { signInWithOAuth } } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: {} } }));
vi.mock("@/lib/app-context", () => ({
  useApp: () => ({ authModalOpen: true, setAuthModalOpen: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

describe("Google login", () => {
  it("requests account selection on every sign-in attempt", async () => {
    render(<AuthModal />);
    const button = screen.getByRole("button", { name: /^Continue with Google$/ });
    for (let attempt = 1; attempt <= 2; attempt++) {
      fireEvent.click(button);
      await waitFor(() => expect(button).not.toBeDisabled());
      expect(signInWithOAuth).toHaveBeenNthCalledWith(attempt, "google", {
        redirect_uri: window.location.origin,
        extraParams: { prompt: "select_account" },
      });
    }
  });
});