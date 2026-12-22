// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Route } from "@/routes/api/public/avatar/$";

const mocks = vi.hoisted(() => ({ download: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { storage: { from: mocks.from } },
}));

const handlers = Route.options.server?.handlers;
if (!handlers || typeof handlers === "function") throw new Error("Expected direct avatar handlers");
const get = handlers.GET;
if (!get || typeof get !== "function") throw new Error("Expected a GET avatar handler");
const callGet = async (path: string): Promise<Response> => {
  const result = await get({ params: { _splat: path } } as never);
  if (!(result instanceof Response)) throw new Error("Expected an image response");
  return result;
};
const path = "123e4567-e89b-42d3-a456-426614174000/123e4567-e89b-42d3-a456-426614174001.png";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.from.mockReturnValue({ download: mocks.download });
  mocks.download.mockResolvedValue({ data: new Blob(["image"], { type: "image/png" }), error: null });
});

describe("public profile photos", () => {
  it("serves an uploaded image without requiring sign-in or a signed URL", async () => {
    const response = await callGet(path);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=300");
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(mocks.from).toHaveBeenCalledWith("avatars");
    expect(mocks.download).toHaveBeenCalledWith(path);
    expect(await response.text()).toBe("image");
  });

  it("rejects paths outside the generated avatar format", async () => {
    const response = await callGet("../chat-photos/private.png");

    expect(response.status).toBe(404);
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it("does not expose storage errors", async () => {
    mocks.download.mockResolvedValue({ data: null, error: { message: "private storage detail" } });
    const response = await callGet(path);

    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Photo not found");
  });
});
