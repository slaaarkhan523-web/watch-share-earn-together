import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CommentsSheet } from "@/components/CommentsSheet";
import type { VideoComment } from "@/lib/social-client";

const mocks = vi.hoisted(() => ({
  fetchComments: vi.fn(),
  addComment: vi.fn(),
  removeComment: vi.fn(),
  addStickerComment: vi.fn(), replyComment: vi.fn(), likeComment: vi.fn(),
  listeners: [] as { event: string; filter: string; callback: () => void }[],
}));

vi.mock("@/components/ProfileLink", () => ({ ProfileLink: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.mock("@/lib/app-context", () => ({
  useApp: () => ({
    user: { id: "owner" },
    profile: { id: "owner", username: "owner", display_name: "Owner", avatar_url: null },
    setAuthModalOpen: vi.fn(),
  }),
}));
vi.mock("@/lib/social-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/social-client")>();
  return { ...actual, fetchComments: mocks.fetchComments, addComment: mocks.addComment, removeComment: mocks.removeComment, addStickerComment: mocks.addStickerComment, replyComment: mocks.replyComment, likeComment: mocks.likeComment };
});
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
vi.mock("@/components/UserAvatar", () => ({
  UserAvatar: ({ name }: { name: string }) => <span data-testid={`avatar-${name}`}>{name.slice(0, 1)}</span>,
}));

const comment = (id: string, userId: string, name: string, content: string): VideoComment => ({
  id, user_id: userId, content, created_at: "2026-12-22T09:00:00Z",
  person: { id: userId, username: name.toLowerCase(), display_name: name, avatar_url: `${userId}/photo.png` },
});
const ali = comment("c1", "author", "Ali", "First comment");

function renderComments(onCount = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <CommentsSheet videoId="video-1" videoOwnerId="owner" onClose={vi.fn()} onCount={onCount} />
    </QueryClientProvider>,
  );
  return onCount;
}

beforeEach(() => { mocks.removeComment.mockResolvedValue(undefined); });
afterEach(() => { cleanup(); mocks.listeners.length = 0; vi.clearAllMocks(); });

it("shows a new comment from anyone when its INSERT arrives and updates the count", async () => {
  mocks.fetchComments.mockResolvedValueOnce([ali]).mockResolvedValueOnce([comment("c2", "sara-id", "Sara", "New reply"), ali]);
  const onCount = renderComments();
  expect(await screen.findByText("First comment")).toBeVisible();
  expect(screen.getByTestId("avatar-Ali")).toBeVisible();
  await waitFor(() => expect(onCount).toHaveBeenCalledWith(1));

  const incoming = mocks.listeners.find((listener) => listener.event === "INSERT" && listener.filter === "video_id=eq.video-1");
  expect(incoming).toBeDefined();
  act(() => { incoming?.callback(); });

  expect(await screen.findByText("New reply")).toBeVisible();
  await waitFor(() => expect(onCount).toHaveBeenCalledWith(2));
});

it("lets the video owner delete another person's comment and updates the count", async () => {
  mocks.fetchComments.mockResolvedValue([ali]);
  const onCount = renderComments();
  fireEvent.click(await screen.findByRole("button", { name: "Delete comment by Ali" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));

  await waitFor(() => expect(mocks.removeComment).toHaveBeenCalledWith("c1"));
  await waitFor(() => expect(screen.queryByText("First comment")).not.toBeInTheDocument());
  expect(screen.getByText("No comments yet. Be the first to comment.")).toBeVisible();
  await waitFor(() => expect(onCount).toHaveBeenCalledWith(0));
});

it("shows the signed-in person's new comment immediately", async () => {
  mocks.fetchComments.mockResolvedValue([ali]);
  mocks.addComment.mockResolvedValue({ id: "c3", user_id: "owner", content: "My reply", created_at: "2026-12-22T10:00:00Z" });
  renderComments();
  fireEvent.change(await screen.findByLabelText("Add a comment"), { target: { value: "My reply" } });
  fireEvent.click(screen.getByRole("button", { name: "Post" }));

  expect(await screen.findByText("My reply")).toBeVisible();
  expect(mocks.addComment).toHaveBeenCalledWith("video-1", "owner", "My reply");
  expect(screen.getByLabelText("Add a comment")).toHaveValue("");
});

it("sticker comments keep profile identity and support likes and replies", async () => {
  const sticker: VideoComment = { ...ali, comment_type: "sticker", sticker_id: "one", sticker_url: "https://sidoo-pictures.b-cdn.net/stickers/one.webp" };
  mocks.fetchComments.mockResolvedValue([sticker]); mocks.likeComment.mockResolvedValue(undefined);
  mocks.replyComment.mockResolvedValue({ id: "reply", user_id: "owner", content: "Nice", created_at: ali.created_at, parent_id: ali.id });
  renderComments();
  expect(await screen.findByRole("button", { name: "Sticker options" })).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Like comment by Ali" }));
  expect(await screen.findByRole("button", { name: "Unlike comment by Ali" })).toBeVisible();
  expect(mocks.likeComment).toHaveBeenCalledWith("owner", "c1", true);
  fireEvent.click(screen.getByRole("button", { name: "Reply" }));
  fireEvent.change(screen.getByLabelText("Add a comment"), { target: { value: "Nice" } });
  fireEvent.click(screen.getByRole("button", { name: "Post" }));
  expect(await screen.findByText("Nice")).toBeVisible(); expect(mocks.replyComment).toHaveBeenCalledWith("video-1", "owner", "Nice", "c1");
});
