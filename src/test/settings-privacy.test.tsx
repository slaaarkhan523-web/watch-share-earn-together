import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { AppProvider, useApp } from "@/lib/app-context";

const mocks = vi.hoisted(() => {
  const on = vi.fn().mockReturnThis();
  const maybeSingle = vi.fn().mockResolvedValue({ data: { id: 1, app_name: "Sidoo", earning_enabled: false, earning_banner_text: "Earning Coming Soon" } });
  return { on, from: vi.fn(() => ({ select: vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle })) })) })) };
});

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: mocks.from,
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    },
    channel: vi.fn(() => ({ on: mocks.on, subscribe: vi.fn() })),
    removeChannel: vi.fn(),
  },
}));

function DisplaySettings() {
  const { appSettings } = useApp();
  return <span>{appSettings?.app_name}: {appSettings?.earning_banner_text}</span>;
}

describe("Public settings privacy", () => {
  it("loads display settings without requesting internal platform statistics", async () => {
    render(<QueryClientProvider client={new QueryClient()}><AppProvider><DisplaySettings /></AppProvider></QueryClientProvider>);
    expect(await screen.findByText("Sidoo: Earning Coming Soon")).toBeInTheDocument();
    expect(mocks.from).toHaveBeenCalledWith("app_public_settings");
    expect(mocks.from).not.toHaveBeenCalledWith("app_settings");
  });

  it("keeps public setting updates on the statistics-free channel", async () => {
    render(<QueryClientProvider client={new QueryClient()}><AppProvider><DisplaySettings /></AppProvider></QueryClientProvider>);
    await waitFor(() => expect(mocks.on).toHaveBeenCalledWith("postgres_changes", expect.objectContaining({ table: "app_public_settings" }), expect.any(Function)));
    expect(mocks.on).not.toHaveBeenCalledWith("postgres_changes", expect.objectContaining({ table: "app_settings" }), expect.any(Function));
  });
});