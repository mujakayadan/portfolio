import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import App from "../App";

vi.mock("../components/canvas/Computers", () => ({
  default: () => <div data-testid="computers-canvas" />,
}));

vi.mock("../components/canvas/Stars", () => ({
  default: () => <div data-testid="stars-canvas" />,
}));

vi.mock("../components/canvas/Earth", () => ({
  default: () => <div data-testid="earth-canvas" />,
}));

vi.mock("../components/ChatBot", () => ({
  default: () => <div data-testid="chatbot" />,
}));

describe("App", () => {
  it("renders navbar and hero content", async () => {
    window.history.pushState({}, "", "/");
    render(<App />);

    expect(screen.getAllByText(/Muja Kayadan/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Hi, I'm/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /skip to content/i })).toBeInTheDocument();

    expect(await screen.findByTestId("earth-canvas")).toBeInTheDocument();
    expect(await screen.findByTestId("stars-canvas")).toBeInTheDocument();
    expect(await screen.findByText(/Skills\./i)).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Awards" })).toBeInTheDocument();
  });

  it("scrolls to a lazy-loaded #hash section once mounted on initial load", async () => {
    const scrollIntoViewMock = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoViewMock;

    window.history.pushState({}, "", "/#projects");
    render(<App />);

    const projectsHeading = await screen.findByRole("heading", { name: /Projects\./i });
    const projectsSection = projectsHeading.closest("section");
    expect(projectsSection).not.toBeNull();
    expect(projectsSection?.querySelector("#projects")).not.toBeNull();

    await waitFor(() => {
      expect(scrollIntoViewMock).toHaveBeenCalledWith({ behavior: "smooth" });
    });

    const calledOnProjects = scrollIntoViewMock.mock.instances.some(
      (instance) => (instance as HTMLElement).id === "projects",
    );
    expect(calledOnProjects).toBe(true);
  });
});
