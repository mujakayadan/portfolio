import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SharedChat } from "../components/SharedChat";
import { trackActivity } from "../services/activityLogger";
import {
  PortfolioChatApiError,
  type PortfolioChatResponse,
  sendPortfolioChatMessage,
} from "../services/portfolioChatApi";

vi.mock("../services/activityLogger", () => ({
  trackActivity: vi.fn(),
}));

describe("SharedChat call-bot", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ text: "AI introduction" }) }),
    );
    Element.prototype.scrollIntoView = vi.fn();
    vi.mocked(trackActivity).mockClear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    Reflect.deleteProperty(window, "SpeechRecognition");
    Reflect.deleteProperty(window, "webkitSpeechRecognition");
    Reflect.deleteProperty(window, "matchMedia");
  });

  it("opens a contextual question as an editable draft without starting a call", () => {
    render(<SharedChat />);
    act(() => {
      window.dispatchEvent(new CustomEvent("muja:call", { detail: { question: "Why U-Net?" } }));
    });
    expect(screen.getByLabelText("Chat message")).toHaveValue("Why U-Net?");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("opens the console without playing audio and stages commands without sending", () => {
    render(<SharedChat />);
    fireEvent.click(screen.getByRole("button", { name: /Talk to muja/i }));
    fireEvent.click(screen.getByRole("button", { name: "Text chat" }));
    const input = screen.getByLabelText("Chat message");
    fireEvent.change(input, { target: { value: "/" } });
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });
    expect((input as HTMLTextAreaElement).value).toContain("projects");
    fireEvent.click(screen.getByRole("button", { name: "/ commands" }));
    fireEvent.keyDown(input, { key: "Escape" });
    expect((input as HTMLTextAreaElement).value).toContain("projects");
    expect(fetch).not.toHaveBeenCalled();
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled();
  });

  it("moves and minimizes the call and carries typed questions to the console", async () => {
    render(<SharedChat />);
    fireEvent.click(screen.getByRole("button", { name: /Talk to muja/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Answer call/ }));
    await screen.findByText("AI introduction");
    fireEvent.click(screen.getByRole("button", { name: "Move left" }));
    fireEvent.click(screen.getByRole("button", { name: "Minimize" }));
    expect(screen.queryByRole("button", { name: "Type" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Expand" }));
    fireEvent.click(screen.getByRole("button", { name: "Type" }));
    fireEvent.change(screen.getByLabelText("Voice call question"), {
      target: { value: "Walk through your research" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Text chat" }));
    expect(screen.getByLabelText("Chat message")).toHaveValue("Walk through your research");
    expect(screen.getByRole("button", { name: "Move right" })).toBeVisible();
  });
  it("walks the full idle -> ringing -> connected -> chat -> idle state machine", async () => {
    render(<SharedChat site="portfolio" />);

    // Idle launcher
    const launcher = screen.getByRole("button", { name: /Talk to muja\.agent/i });
    expect(launcher).toHaveTextContent("Talk to");
    expect(launcher).toHaveTextContent("muja.agent");

    // idle -> ringing
    fireEvent.click(launcher);
    expect(screen.getByRole("region", { name: /Incoming call from muja\.agent/i })).toBeVisible();
    expect(screen.getByRole("button", { name: /^Answer call/ })).toBeVisible();
    expect(screen.getByRole("button", { name: "Decline call" })).toBeVisible();

    // ringing -> connected
    fireEvent.click(screen.getByRole("button", { name: /^Answer call/ }));
    expect(trackActivity).toHaveBeenCalledWith({ site: "portfolio", event: "chat_open" });
    const connected = screen.getByRole("region", { name: /Connected call with muja\.agent/i });
    expect(connected).toBeVisible();

    expect(await screen.findByText("AI introduction")).toBeVisible();
    expect(connected.querySelector("audio")).toHaveAttribute("src", "/persona/hello.mp3");
    expect(connected.querySelector(".call-portrait img")).toHaveAttribute(
      "src",
      "/persona/studio.webp",
    );
    expect(connected.querySelector("video,canvas")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mute speaker" }));
    expect(screen.getByRole("button", { name: "Unmute speaker" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.ended(connected.querySelector("audio") as HTMLAudioElement);
    expect(connected).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Text chat" }));
    expect(screen.getByRole("region", { name: "AI Assistant Chat" })).toBeVisible();

    // Replay greeting: chat -> connected -> chat via Text chat
    fireEvent.click(screen.getByRole("button", { name: "Join voice call" }));
    expect(screen.getByRole("region", { name: /Connected call with muja\.agent/i })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Text chat" }));
    expect(screen.getByRole("region", { name: "AI Assistant Chat" })).toBeVisible();

    // chat -> idle via Hang Up
    fireEvent.click(screen.getByRole("button", { name: "Hang up" }));
    expect(screen.getByRole("button", { name: /Talk to muja\.agent/i })).toBeVisible();
  });

  it("opens ringing card on window muja:call event and declines back to idle", () => {
    render(<SharedChat site="blog" />);

    act(() => {
      window.dispatchEvent(new CustomEvent("muja:call"));
    });

    expect(screen.getByRole("region", { name: /Incoming call from muja\.agent/i })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Decline call" }));
    expect(screen.getByRole("button", { name: /Talk to muja\.agent/i })).toBeVisible();
    expect(trackActivity).not.toHaveBeenCalled();
  });

  it("keeps captions and offers replay if autoplay fails", async () => {
    vi.mocked(HTMLMediaElement.prototype.play).mockRejectedValueOnce(new Error("blocked"));
    render(<SharedChat />);
    act(() => {
      window.dispatchEvent(new CustomEvent("muja:call", { detail: { topic: "scan" } }));
    });
    expect(await screen.findByText(/Press Play/)).toBeVisible();
    expect(screen.getByText("AI introduction")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(2);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: /Talk to muja/ })).toBeVisible();
  });

  it("routes a project explanation directly to its own clip", async () => {
    render(<SharedChat />);
    act(() => {
      window.dispatchEvent(new CustomEvent("muja:call", { detail: { topic: "chess" } }));
    });
    await screen.findByText("AI introduction");
    expect(fetch).toHaveBeenCalledWith("/persona/chess.json", expect.anything());
    expect(document.querySelector("audio")).toHaveAttribute("src", "/persona/chess.mp3");
  });

  it("hides push-to-talk mic button when SpeechRecognition is unsupported", () => {
    render(<SharedChat site="portfolio" />);
    fireEvent.click(screen.getByRole("button", { name: /Talk to muja\.agent/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Answer call/ }));
    fireEvent.click(screen.getByRole("button", { name: "Text chat" }));

    expect(screen.queryByRole("button", { name: /Push to talk|Stop voice input/i })).toBeNull();
  });

  it("shows push-to-talk mic button when SpeechRecognition is supported and populates transcript", () => {
    const startSpy = vi.fn();
    let capturedOnResult: ((e: unknown) => void) | null = null;
    let capturedOnEnd: (() => void) | null = null;

    class MockSpeechRecognition {
      continuous = false;
      interimResults = false;
      lang = "";
      onresult: ((e: unknown) => void) | null = null;
      onerror: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      start() {
        capturedOnResult = this.onresult;
        capturedOnEnd = this.onend;
        startSpy();
      }
      stop = vi.fn();
      abort = vi.fn();
    }

    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: MockSpeechRecognition,
    });

    render(<SharedChat site="portfolio" />);
    fireEvent.click(screen.getByRole("button", { name: /Talk to muja\.agent/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Answer call/ }));
    fireEvent.click(screen.getByRole("button", { name: "Text chat" }));

    const micBtn = screen.getByRole("button", { name: "Push to talk" });
    fireEvent.click(micBtn);
    expect(startSpy).toHaveBeenCalledTimes(1);

    act(() => {
      capturedOnResult?.({
        results: [{ length: 1, isFinal: true, 0: { transcript: "Tell me about your projects" } }],
      });
      capturedOnEnd?.();
    });

    expect(screen.getByLabelText("Chat message")).toHaveValue("Tell me about your projects");
  });

  it("renders profile lookup status during pending request and displays response", async () => {
    vi.stubEnv("PUBLIC_YARBA_API_URL", "https://api.yarba.app");
    vi.stubEnv("PUBLIC_YARBA_PORTFOLIO_SUBDOMAIN", "muja");

    let resolveFetch: ((value: unknown) => void) | null = null;
    const fetchMock = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    render(<SharedChat site="portfolio" />);
    fireEvent.click(screen.getByRole("button", { name: /Talk to muja\.agent/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Answer call/ }));
    fireEvent.click(screen.getByRole("button", { name: "Text chat" }));

    fireEvent.change(screen.getByLabelText("Chat message"), {
      target: { value: "How does routing work?" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const council = await screen.findByRole("status", {
      name: /Reading YARBA profile/i,
    });
    expect(council).toHaveTextContent("YARBA profile");
    await act(async () => {
      resolveFetch?.({
        ok: true,
        json: async () =>
          ({
            response: "Routing dispatches queries across profile and paper retrievers.",
            conversation_id: "conv-123",
          }) satisfies PortfolioChatResponse,
      });
    });

    expect(
      await screen.findByText("Routing dispatches queries across profile and paper retrievers."),
    ).toBeVisible();
    await waitFor(() => {
      expect(screen.queryByRole("status", { name: /Reading YARBA profile/i })).toBeNull();
    });
    expect(window.sessionStorage.getItem("portfolio_chat_conversation_id")).toBe("conv-123");
  });

  it("renders error message when chat request fails", async () => {
    vi.stubEnv("PUBLIC_YARBA_API_URL", "https://api.yarba.app");
    vi.stubEnv("PUBLIC_YARBA_PORTFOLIO_SUBDOMAIN", "muja");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        text: async () => "Service temporarily unavailable",
      }),
    );

    render(<SharedChat site="blog" />);
    fireEvent.click(screen.getByRole("button", { name: /Talk to muja\.agent/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Answer call/ }));
    fireEvent.click(screen.getByRole("button", { name: "Text chat" }));

    fireEvent.change(screen.getByLabelText("Chat message"), { target: { value: "Ping" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    expect(await screen.findByText("Service temporarily unavailable")).toBeVisible();
  });

  it("opens safe assistant links in a new tab and blocks disallowed URL schemes", async () => {
    vi.stubEnv("PUBLIC_YARBA_API_URL", "https://api.yarba.app");
    vi.stubEnv("PUBLIC_YARBA_PORTFOLIO_SUBDOMAIN", "muja");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () =>
          ({
            response: [
              "[Safe HTTPS](https://example.com/docs)",
              "[Safe HTTP](http://example.com/page)",
              "[Safe Mail](mailto:hello@example.com)",
              "[Safe Local](/papers)",
              "[Bad JS](javascript:alert(1))",
              "[Bad Data](data:text/html,<script>alert(1)</script>)",
              "[Bad IRC](irc://irc.example.com/chan)",
              "[Bad XMPP](xmpp:user@example.com)",
              "[Bad ProtoRel](//evil.example/phish)",
            ].join(" | "),
            conversation_id: "conv-links",
          }) satisfies PortfolioChatResponse,
      }),
    );

    render(<SharedChat site="portfolio" />);
    fireEvent.click(screen.getByRole("button", { name: /Talk to muja\.agent/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Answer call/ }));
    fireEvent.click(screen.getByRole("button", { name: "Text chat" }));

    fireEvent.change(screen.getByLabelText("Chat message"), { target: { value: "Show links" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));

    const httpsLink = await screen.findByRole("link", { name: "Safe HTTPS" });
    expect(httpsLink).toHaveAttribute("href", "https://example.com/docs");
    expect(httpsLink).toHaveAttribute("target", "_blank");
    expect(httpsLink).toHaveAttribute("rel", "noopener noreferrer");

    const httpLink = screen.getByRole("link", { name: "Safe HTTP" });
    expect(httpLink).toHaveAttribute("href", "http://example.com/page");
    expect(httpLink).toHaveAttribute("target", "_blank");
    expect(httpLink).toHaveAttribute("rel", "noopener noreferrer");

    const mailLink = screen.getByRole("link", { name: "Safe Mail" });
    expect(mailLink).toHaveAttribute("href", "mailto:hello@example.com");
    expect(mailLink).toHaveAttribute("target", "_blank");
    expect(mailLink).toHaveAttribute("rel", "noopener noreferrer");

    const localLink = screen.getByRole("link", { name: "Safe Local" });
    expect(localLink).toHaveAttribute("href", "/papers");
    expect(localLink).toHaveAttribute("target", "_blank");
    expect(localLink).toHaveAttribute("rel", "noopener noreferrer");

    for (const label of ["Bad JS", "Bad Data", "Bad IRC", "Bad XMPP", "Bad ProtoRel"]) {
      expect(screen.queryByRole("link", { name: label })).toBeNull();
      expect(screen.getByText(label)).toBeVisible();
    }
  });

  it("pauses ring pulse animations when prefers-reduced-motion is enabled", () => {
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query.includes("prefers-reduced-motion"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    const { container } = render(<SharedChat site="portfolio" />);
    expect(container.querySelector(".muja-ring-pulse-1")).toBeNull();
    expect(container.querySelector(".muja-handset-jiggle")).toBeNull();
  });
});

describe("sendPortfolioChatMessage API contract", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("POSTs exact subdomain, message, conversation_id, and history payload", async () => {
    vi.stubEnv("PUBLIC_YARBA_API_URL", "https://api.yarba.app");
    vi.stubEnv("PUBLIC_YARBA_PORTFOLIO_SUBDOMAIN", "muja");

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ response: "ok", conversation_id: "c1" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const history = [{ role: "user" as const, content: "Hi" }];
    await sendPortfolioChatMessage({
      message: "Hello",
      conversation_id: "c0",
      history,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.yarba.app/api/v1/public/portfolio/chat",
      expect.objectContaining({
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          subdomain: "muja",
          message: "Hello",
          conversation_id: "c0",
          history,
        }),
      }),
    );
  });

  it("throws PortfolioChatApiError when API config is missing", async () => {
    vi.stubEnv("PUBLIC_YARBA_API_URL", "");
    vi.stubEnv("PUBLIC_YARBA_PORTFOLIO_SUBDOMAIN", "");

    await expect(sendPortfolioChatMessage({ message: "Hi" })).rejects.toBeInstanceOf(
      PortfolioChatApiError,
    );
  });
});
