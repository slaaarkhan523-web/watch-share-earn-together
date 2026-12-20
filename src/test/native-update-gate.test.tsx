import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NativeUpdateGate } from "@/components/NativeUpdateGate";

const mocks = vi.hoisted(() => ({ checkNativeAppUpdate: vi.fn(), openNativeUpdateStore: vi.fn() }));
vi.mock("@/lib/native-app-update", () => mocks);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.checkNativeAppUpdate.mockResolvedValue(true);
  mocks.openNativeUpdateStore.mockResolvedValue(undefined);
});
afterEach(cleanup);

describe("Required update screen", () => {
  it("removes app content and stays blocked after Escape, outside clicks and returning from the store", async () => {
    const useApp = vi.fn();
    render(<NativeUpdateGate><button onClick={useApp}>Use app</button></NativeUpdateGate>);
    const button = await screen.findByRole("button", { name: "Update now" });
    expect(screen.queryByRole("button", { name: "Use app" })).not.toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getByRole("main"));
    fireEvent.click(button);
    await waitFor(() => expect(mocks.openNativeUpdateStore).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.popState(window);
    fireEvent(document, new Event("visibilitychange"));
    expect(screen.getByRole("heading", { name: "Update required, please update the app to continue" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Use app" })).not.toBeInTheDocument();
    expect(useApp).not.toHaveBeenCalled();
  });

  it("keeps blocking and permits retry if the store cannot open", async () => {
    mocks.openNativeUpdateStore.mockRejectedValueOnce(new Error("Unavailable"));
    render(<NativeUpdateGate><button>Use app</button></NativeUpdateGate>);
    fireEvent.click(await screen.findByRole("button", { name: "Update now" }));
    await screen.findByRole("alert");
    expect(screen.queryByRole("button", { name: "Use app" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Update now" }));
    await waitFor(() => expect(mocks.openNativeUpdateStore).toHaveBeenCalledTimes(2));
    expect(screen.queryByRole("button", { name: "Use app" })).not.toBeInTheDocument();
  });

  it("keeps the normal app when the startup check does not require blocking", async () => {
    mocks.checkNativeAppUpdate.mockResolvedValue(false);
    render(<NativeUpdateGate><button>Use app</button></NativeUpdateGate>);
    await waitFor(() => expect(mocks.checkNativeAppUpdate).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Use app" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Update now" })).not.toBeInTheDocument();
  });
});