import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NativeAdFeed } from "@capacitor-community/admob";
import { AppOpenAd } from "@/components/AppOpenAd";
import { NativeFeedAd, useNativeFeedAds } from "@/components/NativeFeedAds";

const state = vi.hoisted(() => ({
  context: { appSettings: { ads_enabled: true, native_enabled: true, app_open_enabled: true, admob_native_id: "native-unit", admob_app_open_id: "open-unit" }, isVip: false, loading: false },
  showOpen: vi.fn(),
  createFeed: vi.fn(),
  attach: vi.fn(), detach: vi.fn(), destroy: vi.fn(), pause: vi.fn(), resume: vi.fn(),
}));
vi.mock("@/lib/app-context", () => ({ useApp: () => state.context }));
vi.mock("@/lib/admob-native", () => ({
  isNativeAdMobPlatform: () => true,
  showNativeAppOpen: state.showOpen,
  createNativeAdFeed: state.createFeed,
}));
const manager = { attach: state.attach, detach: state.detach, destroy: state.destroy, pause: state.pause, resume: state.resume } as unknown as NativeAdFeed;
function Feed({ overlay = false }: { overlay?: boolean }) {
  const feed = useNativeFeedAds(overlay);
  return feed ? <NativeFeedAd feed={feed} slotKey="after-video-5" /> : null;
}
beforeEach(() => {
  vi.clearAllMocks();
  state.context.isVip = false;
  state.context.loading = false;
  state.context.appSettings.ads_enabled = true;
  state.showOpen.mockResolvedValue(true);
  state.createFeed.mockResolvedValue(manager);
  state.pause.mockResolvedValue(undefined);
  state.destroy.mockResolvedValue(undefined);
});
afterEach(cleanup);
describe("new native ad placements", () => {
  it("allows App Open over the launch splash, not after user interaction", () => {
    render(<><div className="fixed inset-0 z-50"><img alt="Sidoo" /></div><AppOpenAd /></>);
    expect(state.showOpen).toHaveBeenCalledOnce();
    const canPresent = state.showOpen.mock.calls[0]?.[1] as () => boolean;
    expect(canPresent()).toBe(true);
    fireEvent.pointerDown(document.body);
    expect(canPresent()).toBe(false);
  });
  it("does not show App Open over a sign-in or age dialog", () => {
    render(<><section role="dialog">Confirm your age</section><AppOpenAd /></>);
    const canPresent = state.showOpen.mock.calls[0]?.[1] as () => boolean;
    expect(canPresent()).toBe(false);
  });
  it("waits for account eligibility before attempting App Open", () => {
    state.context.loading = true;
    const view = render(<AppOpenAd />);
    expect(state.showOpen).not.toHaveBeenCalled();
    state.context.loading = false;
    state.context.isVip = true;
    view.rerender(<AppOpenAd />);
    expect(state.showOpen).not.toHaveBeenCalled();
    state.context.isVip = false;
    view.rerender(<AppOpenAd />);
    expect(state.showOpen).toHaveBeenCalledWith("open-unit", expect.any(Function));
  });
  it("attaches the native slot by stable key and releases it when leaving the feed", async () => {
    const view = render(<Feed />);
    await waitFor(() => expect(screen.getByTestId("native-ad-slot")).toBeInTheDocument());
    await waitFor(() => expect(state.attach).toHaveBeenCalledWith("after-video-5", screen.getByTestId("native-ad-slot")));
    view.unmount();
    expect(state.detach).toHaveBeenCalledOnce();
    expect(state.destroy).toHaveBeenCalledOnce();
  });
  it("hides native ads while comments or other overlays cover the feed", async () => {
    const view = render(<Feed />);
    await waitFor(() => expect(state.attach).toHaveBeenCalledOnce());
    view.rerender(<Feed overlay />);
    expect(state.pause).toHaveBeenCalledOnce();
    view.rerender(<Feed />);
    expect(state.resume).toHaveBeenCalledTimes(2);
  });
  it("renders no native slot when ads are disabled or unavailable", async () => {
    state.context.appSettings.ads_enabled = false;
    const view = render(<Feed />);
    expect(state.createFeed).not.toHaveBeenCalled();
    expect(screen.queryByTestId("native-ad-slot")).not.toBeInTheDocument();
    state.context.appSettings.ads_enabled = true;
    state.createFeed.mockResolvedValue(null);
    await act(async () => { view.rerender(<Feed />); });
    expect(state.createFeed).toHaveBeenCalledWith("native-unit");
    expect(screen.queryByTestId("native-ad-slot")).not.toBeInTheDocument();
  });
});