import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SYSTEM_NODES, UPSTREAM_PAPER_REPOS } from "../components/system/pipelineData";
import { SystemMap } from "../components/system/SystemMap";

function mockMatchMedia(matches: boolean) {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-reduced-motion: reduce)" ? matches : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe("SystemMap", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("renders all major pipeline nodes in the SVG diagram", () => {
    mockMatchMedia(false);
    render(<SystemMap />);

    for (const node of SYSTEM_NODES) {
      expect(
        screen.getByRole("button", { name: `${node.label}: ${node.sublabel}` }),
      ).toBeInTheDocument();
    }

    const inspector = screen.getByTestId("system-inspector");
    expect(within(inspector).getByText("YARBA API")).toBeInTheDocument();
    expect(within(inspector).getByText("GET /api/v1/public/portfolio/content")).toBeInTheDocument();
    expect(within(inspector).getByText("POST /api/v1/public/portfolio/chat")).toBeInTheDocument();
    expect(within(inspector).getByText("POST /api/v1/public/portfolio/events")).toBeInTheDocument();
    expect(
      within(inspector).getByText("GET /api/v1/public/portfolio/analytics/popular"),
    ).toBeInTheDocument();
  });

  it("shows real repo, workflow, and edge details when clicking nodes", () => {
    mockMatchMedia(false);
    render(<SystemMap />);

    const inspector = screen.getByTestId("system-inspector");

    fireEvent.click(screen.getByRole("button", { name: /12 Upstream Paper Repos/i }));
    expect(within(inspector).getByText("notify-paper-updated")).toBeInTheDocument();
    expect(within(inspector).getByText("validate-paper-reusable")).toBeInTheDocument();
    for (const repo of UPSTREAM_PAPER_REPOS) {
      expect(within(inspector).getByText(repo)).toBeInTheDocument();
    }

    fireEvent.click(screen.getByRole("button", { name: /CloudFront Edge:/i }));
    expect(within(inspector).getAllByText("E1P8GRHWEERZVK").length).toBeGreaterThanOrEqual(1);
    expect(within(inspector).getByText("mujakayadan-dir-index")).toBeInTheDocument();

    const personaNode = screen.getByRole("button", { name: /Ops-Persona Call Asset/i });
    fireEvent.click(personaNode);
    expect(within(inspector).getByText("public/persona/studio.webp")).toBeInTheDocument();
  });

  it("toggles tracing state and populates the per-hop log readout", () => {
    vi.useFakeTimers();
    mockMatchMedia(false);
    render(<SystemMap />);

    const traceBtn = screen.getByRole("button", { name: /Trace a request/i });
    expect(traceBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(traceBtn);
    const stopBtn = screen.getByRole("button", { name: /Stop trace/i });
    expect(stopBtn).toHaveAttribute("aria-pressed", "true");

    const traceLog = screen.getByTestId("trace-log");
    expect(within(traceLog).getByText(/paper-repos -> gh-workflows/i)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1200);
    });
    expect(within(traceLog).getByText(/gh-workflows -> latex-ast/i)).toBeInTheDocument();

    fireEvent.click(stopBtn);
    expect(screen.getByRole("button", { name: /Trace a request/i })).toHaveAttribute(
      "aria-pressed",
      "false",
    );

    fireEvent.click(screen.getByRole("button", { name: /Reset/i }));
    expect(within(traceLog).getByText(/Idle\./i)).toBeInTheDocument();
  });

  it("steps through the publication trace one hop at a time", () => {
    mockMatchMedia(false);
    render(<SystemMap />);
    const step = screen.getByRole("button", { name: "Step +1" });
    fireEvent.click(step);
    fireEvent.click(step);
    expect(screen.getByRole("status")).toHaveTextContent("gh-workflows -> latex-ast");
    expect(screen.getByRole("button", { name: /resume/i })).toBeVisible();
  });
  it("honors prefers-reduced-motion", () => {
    mockMatchMedia(true);
    render(<SystemMap />);
    expect(screen.getByText("REDUCED MOTION")).toBeInTheDocument();
  });
});
