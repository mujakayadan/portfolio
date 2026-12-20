import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AgentSwarm, BootReveal, PacketDivider, ProbeReticle, TraceRail } from "../components/fx";
import { ScifiCanvas } from "../components/ScifiCanvas";

interface MockMediaOptions {
  reducedMotion: boolean;
  finePointer?: boolean;
  viewportWidth?: number;
}

function mockMatchMedia({
  reducedMotion,
  finePointer = true,
  viewportWidth = 1600,
}: MockMediaOptions) {
  const listeners = new Map<string, Set<(e: MediaQueryListEvent) => void>>();
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn((query: string) => {
      let matches = false;
      if (query.includes("prefers-reduced-motion")) {
        matches = reducedMotion;
      } else if (query.includes("pointer: fine")) {
        matches = finePointer;
      } else {
        const minWidthMatch = /min-width:\s*(\d+)px/.exec(query);
        if (minWidthMatch?.[1]) {
          matches = viewportWidth >= Number(minWidthMatch[1]);
        }
      }
      return {
        matches,
        media: query,
        onchange: null,
        addEventListener: (event: string, cb: (e: MediaQueryListEvent) => void) => {
          const set = listeners.get(event) ?? new Set();
          set.add(cb);
          listeners.set(event, set);
        },
        removeEventListener: (event: string, cb: (e: MediaQueryListEvent) => void) => {
          listeners.get(event)?.delete(cb);
        },
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      };
    }),
  });
}

function createMockCanvasContext() {
  const fillText = vi.fn();
  const drawImage = vi.fn();
  const gradient = { addColorStop: vi.fn() };
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineDashOffset: 0,
    font: "",
    textAlign: "left",
    textBaseline: "middle",
    shadowColor: "",
    shadowBlur: 0,
    fillRect: vi.fn(),
    fillText,
    drawImage,
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    arc: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    setTransform: vi.fn(),
    setLineDash: vi.fn(),
    createRadialGradient: vi.fn(() => gradient),
    createLinearGradient: vi.fn(() => gradient),
  };
  return { ctx, fillText, drawImage };
}

class MockIntersectionObserver {
  private callback: IntersectionObserverCallback;
  static instances: MockIntersectionObserver[] = [];

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }

  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
  takeRecords = vi.fn(() => []);

  trigger(isIntersecting: boolean) {
    const entry = { isIntersecting } as IntersectionObserverEntry;
    this.callback([entry], this as unknown as IntersectionObserver);
  }
}

describe("MUJA//OS ambient FX", () => {
  const originalIO = globalThis.IntersectionObserver;
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  const originalRAF = window.requestAnimationFrame;
  const originalCAF = window.cancelAnimationFrame;

  beforeEach(() => {
    MockIntersectionObserver.instances = [];
    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;
    mockMatchMedia({ reducedMotion: false, viewportWidth: 1600 });
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
  });

  afterEach(() => {
    globalThis.IntersectionObserver = originalIO;
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    window.requestAnimationFrame = originalRAF;
    window.cancelAnimationFrame = originalCAF;
    vi.restoreAllMocks();
  });

  describe("ScifiCanvas", () => {
    it("renders control-plane nodes from props without textbook algorithm HUD labels", () => {
      const { ctx, fillText, drawImage } = createMockCanvasContext();
      HTMLCanvasElement.prototype.getContext = vi.fn(
        () => ctx,
      ) as unknown as typeof HTMLCanvasElement.prototype.getContext;

      const projectNodes = ["YARBA", "Genoformer", "Egg Sexing"];
      const { container } = render(<ScifiCanvas nodes={projectNodes} />);

      const wrapper = container.querySelector('[data-component="control-plane-canvas"]');
      expect(wrapper).toHaveAttribute("data-nodes", "YARBA,Genoformer,Egg Sexing");

      const text = container.textContent ?? "";
      expect(text).toContain("MESH.LIVE");
      expect(text).not.toMatch(/DIJKSTRA|TSP|BST|d\*\(S,T\)/i);

      const drawnLabels = fillText.mock.calls.map((call) => call[0]);
      expect(drawnLabels).toEqual(expect.arrayContaining(projectNodes));
      expect(drawImage).toHaveBeenCalled();
      expect(ctx.shadowBlur).toBe(0);
    });

    it("falls back to neutral relay nodes when nodes array is empty", () => {
      const { ctx } = createMockCanvasContext();
      HTMLCanvasElement.prototype.getContext = vi.fn(
        () => ctx,
      ) as unknown as typeof HTMLCanvasElement.prototype.getContext;

      const { container } = render(<ScifiCanvas nodes={[]} />);
      const wrapper = container.querySelector('[data-component="control-plane-canvas"]');
      expect(wrapper?.getAttribute("data-nodes")).toContain("gw-01");
    });

    it("renders static frame with zero RAF loop when prefers-reduced-motion is enabled", () => {
      mockMatchMedia({ reducedMotion: true, viewportWidth: 1600 });
      const { ctx, fillText } = createMockCanvasContext();
      HTMLCanvasElement.prototype.getContext = vi.fn(
        () => ctx,
      ) as unknown as typeof HTMLCanvasElement.prototype.getContext;

      const rafSpy = vi.spyOn(window, "requestAnimationFrame");
      const { container } = render(<ScifiCanvas nodes={["Alpha", "Beta"]} />);

      const wrapper = container.querySelector('[data-component="control-plane-canvas"]');
      expect(wrapper).toHaveAttribute("data-reduced-motion", "true");
      expect(rafSpy).not.toHaveBeenCalled();
      expect(fillText).toHaveBeenCalled();
    });
  });

  describe("TraceRail", () => {
    const sections = [
      { id: "profile", label: "profile" },
      { id: "experience", label: "experience" },
      { id: "projects", label: "projects" },
    ];

    it("renders full labeled OpenTelemetry spans at >= 1536px", () => {
      mockMatchMedia({ reducedMotion: false, viewportWidth: 1600 });
      render(<TraceRail sections={sections} />);

      const rail = screen.getByLabelText("Request trace navigation");
      expect(rail).toHaveAttribute("data-rail-mode", "labeled");
      expect(screen.getByRole("button", { name: "profile" })).toHaveTextContent("profile");
      expect(screen.getByRole("button", { name: "experience" })).toHaveTextContent("experience");
      expect(screen.getByRole("button", { name: "projects" })).toHaveTextContent("projects");
    });

    it("renders compact dot rail without labels at 1280px..1535px", () => {
      mockMatchMedia({ reducedMotion: false, viewportWidth: 1280 });
      render(<TraceRail sections={sections} />);

      const rail = screen.getByLabelText("Request trace navigation");
      expect(rail).toHaveAttribute("data-rail-mode", "compact");
      const profileBtn = screen.getByRole("button", { name: "profile" });
      expect(profileBtn.textContent).toBe("");
    });

    it("hides rail completely below 1280px to prevent content overlap", () => {
      mockMatchMedia({ reducedMotion: false, viewportWidth: 1024 });
      const { container } = render(<TraceRail sections={sections} />);
      expect(container.querySelector("aside")).toBeNull();
    });

    it("marks reduced-motion cleanly and renders nothing when empty", () => {
      mockMatchMedia({ reducedMotion: true, viewportWidth: 1600 });
      const { container, rerender } = render(<TraceRail sections={[{ id: "s1", label: "s1" }]} />);
      expect(container.querySelector("aside")).toHaveAttribute("data-reduced-motion", "true");

      rerender(<TraceRail sections={[]} />);
      expect(container.querySelector("aside")).toBeNull();
    });
  });

  describe("BootReveal", () => {
    it("renders deterministic standby SSR markup matching client pre-effect state", () => {
      mockMatchMedia({ reducedMotion: true });
      const ssrHtml = renderToString(
        <BootReveal id="hydrate-test" service="core">
          <p>Hydration safe</p>
        </BootReveal>,
      );
      expect(ssrHtml).toContain('data-boot-state="standby"');
      expect(ssrHtml).toContain('data-reduced-motion="false"');
    });

    it("starts on standby and reveals service boot banner upon intersection", () => {
      render(
        <BootReveal id="exp" service="timeline">
          <p>Timeline payload</p>
        </BootReveal>,
      );

      const section = document.getElementById("exp");
      expect(section).toHaveAttribute("data-service", "timeline");
      expect(section).toHaveAttribute("data-boot-state", "standby");
      expect(screen.getByText("Timeline payload")).toBeInTheDocument();

      act(() => {
        for (const observer of MockIntersectionObserver.instances) {
          observer.trigger(true);
        }
      });

      expect(section).toHaveAttribute("data-boot-state", "active");
      expect(section?.textContent).toContain("[  OK  ]");
      expect(section?.textContent).toContain("Started");
    });

    it("scrambles only once and does not re-scramble on tab refocus", () => {
      const rafSpy = vi.spyOn(window, "requestAnimationFrame");
      render(
        <BootReveal id="once" service="registry">
          <p>Payload</p>
        </BootReveal>,
      );

      act(() => {
        for (const observer of MockIntersectionObserver.instances) {
          observer.trigger(true);
        }
      });

      const callsAfterBoot = rafSpy.mock.calls.length;
      expect(callsAfterBoot).toBeGreaterThan(0);

      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "hidden",
      });
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });

      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "visible",
      });
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });

      expect(rafSpy.mock.calls.length).toBe(callsAfterBoot);
    });

    it("boots cleanly via effect under prefers-reduced-motion", () => {
      mockMatchMedia({ reducedMotion: true });
      render(
        <BootReveal id="proj" service="registry">
          <p>Registry payload</p>
        </BootReveal>,
      );

      const section = document.getElementById("proj");
      expect(section).toHaveAttribute("data-boot-state", "active");
      expect(section).toHaveAttribute("data-reduced-motion", "true");
      expect(section?.textContent).toContain("registry.service");
    });
  });

  describe("PacketDivider", () => {
    it("displays source and target endpoints and pauses when offscreen", () => {
      const { container } = render(<PacketDivider from="profile" to="experience" />);
      const divider = container.querySelector('[data-from="profile"][data-to="experience"]');
      expect(divider).toHaveAttribute("data-animating", "true");

      act(() => {
        for (const observer of MockIntersectionObserver.instances) {
          observer.trigger(false);
        }
      });

      expect(divider).toHaveAttribute("data-animating", "false");
    });

    it("disables packet animation under prefers-reduced-motion", () => {
      mockMatchMedia({ reducedMotion: true });
      const { container } = render(<PacketDivider from="a" to="b" />);
      const divider = container.querySelector('[data-from="a"][data-to="b"]');
      expect(divider).toHaveAttribute("data-reduced-motion", "true");
      expect(divider).toHaveAttribute("data-animating", "false");
      expect(container.querySelector(".fx-packet-runner")).toBeNull();
    });
  });

  describe("AgentSwarm", () => {
    it("renders all four Plenum-style role agents and hides below md", () => {
      const { container } = render(<AgentSwarm />);
      const swarm = container.querySelector('[data-component="agent-swarm"]');
      expect(swarm).toHaveClass("hidden", "md:block");
      expect(container.querySelector('[data-agent-role="planner"]')).toBeInTheDocument();
      expect(container.querySelector('[data-agent-role="researcher"]')).toBeInTheDocument();
      expect(container.querySelector('[data-agent-role="critic"]')).toBeInTheDocument();
      expect(container.querySelector('[data-agent-role="builder"]')).toBeInTheDocument();
    });

    it("respects prefers-reduced-motion with no status-tag loop animation", () => {
      mockMatchMedia({ reducedMotion: true });
      const { container } = render(<AgentSwarm />);
      const swarm = container.querySelector('[data-component="agent-swarm"]');
      expect(swarm).toHaveAttribute("data-reduced-motion", "true");
      expect(container.querySelector(".fx-status-tag")).toBeNull();
    });
  });

  describe("ProbeReticle", () => {
    it("disables cleanly under prefers-reduced-motion", () => {
      mockMatchMedia({ reducedMotion: true });
      const { container } = render(<ProbeReticle />);
      expect(container.firstChild).toBeNull();
    });
  });
});
