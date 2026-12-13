import { afterEach, describe, expect, it, vi } from "vitest";
import { trackActivity } from "../services/activityLogger";

describe("trackActivity", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("no-ops when YARBA env vars are missing", () => {
    vi.stubEnv("VITE_YARBA_API_URL", "");
    vi.stubEnv("VITE_YARBA_PORTFOLIO_SUBDOMAIN", "");
    const sendBeacon = vi.fn();
    vi.stubGlobal("navigator", { sendBeacon });

    trackActivity({ event: "page_view", path: "/" });
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it("sends portfolio activity payload via sendBeacon", () => {
    vi.stubEnv("VITE_YARBA_API_URL", "https://api.yarba.app/");
    vi.stubEnv("VITE_YARBA_PORTFOLIO_SUBDOMAIN", "Muja");
    const sendBeacon = vi.fn().mockReturnValue(true);
    vi.stubGlobal("navigator", { sendBeacon });

    trackActivity({
      event: "blog_cta_click",
      path: "/",
      target: "https://blog.mujakayadan.com",
    });

    expect(sendBeacon).toHaveBeenCalledTimes(1);
    const [url, blob] = sendBeacon.mock.calls[0] as [string, Blob];
    expect(url).toBe("https://api.yarba.app/api/v1/public/portfolio/events");
    expect(blob.type).toBe("text/plain");
  });
});
