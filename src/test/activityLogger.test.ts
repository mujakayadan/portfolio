import { afterEach, describe, expect, it, vi } from "vitest";
import { trackActivity } from "../services/activityLogger";

describe("trackActivity", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("no-ops when YARBA env vars are unset", () => {
    vi.stubEnv("PUBLIC_YARBA_API_URL", "");
    vi.stubEnv("PUBLIC_YARBA_PORTFOLIO_SUBDOMAIN", "");
    const sendBeacon = vi.fn();
    vi.stubGlobal("navigator", { sendBeacon });

    trackActivity({ site: "portfolio", event: "page_view", path: "/" });
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it("sends text/plain payload via sendBeacon", () => {
    vi.stubEnv("PUBLIC_YARBA_API_URL", "https://api.yarba.app/");
    vi.stubEnv("PUBLIC_YARBA_PORTFOLIO_SUBDOMAIN", "Muja");
    const sendBeacon = vi.fn().mockReturnValue(true);
    vi.stubGlobal("navigator", { sendBeacon });

    trackActivity({
      site: "blog",
      event: "paper_view",
      path: "/papers/genoformer",
      target: "genoformer",
      metadata: { lang: "en", title: "GenoFormer" },
    });

    expect(sendBeacon).toHaveBeenCalledTimes(1);
    const [url, blob] = sendBeacon.mock.calls[0] as [string, Blob];
    expect(url).toBe("https://api.yarba.app/api/v1/public/portfolio/events");
    expect(blob.type).toBe("text/plain");
  });
});
