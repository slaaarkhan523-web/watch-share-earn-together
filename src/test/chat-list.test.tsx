import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ChatList } from "@/components/chat/ChatList";

const mocks = vi.hoisted(() => ({
  fetchChatList: vi.fn(),
  listeners: [] as { event: string; filter: string; callback: () => void }[],
}));
vi.mock("@/components/ProfileLink", () => ({ ProfileLink: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.mock("@/lib/chat-client", () => ({
  fetchChatList: mocks.fetchChatList,
  fetchPeople: async () => [
    { id: "a", username: "ali", display_name: "Ali", avatar_url: null },
    { id: "b", username: "sara", display_name: "Sara", avatar_url: null },
  ],
  deleteChat: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel: () => {
      const channel = {
        on: (_kind: string, options: { event: string; filter: string }, callback: () => void) => {
          mocks.listeners.push({ ...options, callback });
          return channel;
        },
        subscribe: () => channel,
      };
      return channel;
    },
    removeChannel: vi.fn(),
  },
}));
afterEach(() => { cleanup(); mocks.listeners.length = 0; vi.clearAllMocks(); });

it("moves a chat to the top when an incoming message refreshes the open list", async () => {
  const summary = (peer_id: string, created_at: string) => ({
    peer_id, created_at, content: "Hello", has_photo: false, sender_id: peer_id,
    delivered_at: null, read_at: null, unread: 1,
  });
  mocks.fetchChatList.mockResolvedValue([
    summary("b", "2026-12-20T04:00:00Z"), summary("a", "2026-12-20T05:00:00Z"),
  ]);
  render(<ChatList me="me" blocked={new Set()} onOpen={() => {}} />);
  await screen.findByRole("button", { name: "Chat with Ali" });
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
    expect.stringContaining("Ali"), expect.stringContaining("Sara"),
  ]);
  mocks.fetchChatList.mockResolvedValue([
    summary("a", "2026-12-20T05:00:00Z"), summary("b", "2026-12-20T05:07:00Z"),
  ]);
  const incoming = mocks.listeners.find((listener) => listener.event === "INSERT" && listener.filter === "recipient_id=eq.me");
  expect(incoming).toBeDefined();
  act(() => { incoming?.callback(); });
  await waitFor(() => expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
    expect.stringContaining("Sara"), expect.stringContaining("Ali"),
  ]));
});