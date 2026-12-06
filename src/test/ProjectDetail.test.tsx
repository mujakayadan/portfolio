import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import ProjectDetail from "../components/ProjectDetail";

vi.mock("../context/PortfolioContext", () => ({
  usePortfolio: () => ({
    fullName: "Muja Kayadan",
    projects: [
      {
        name: "Wildlife Detector",
        description: "Full description of the wildlife detector project.",
        tags: [
          { name: "Python", color: "blue-text-gradient" },
          { name: "YOLOv8", color: "green-text-gradient" },
        ],
        image: "/wildlife.png",
        source_code_link: "https://github.com/mujakayadan/wildlife",
        live_project_link: "https://wildlife.example.com",
      },
    ],
  }),
}));

describe("ProjectDetail", () => {
  it("renders the matching project details and links", () => {
    render(
      <MemoryRouter initialEntries={["/projects/wildlife-detector"]}>
        <Routes>
          <Route path="/projects/:slug" element={<ProjectDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Wildlife Detector" })).toBeInTheDocument();
    expect(
      screen.getByText("Full description of the wildlife detector project."),
    ).toBeInTheDocument();
    expect(screen.getByText("#Python")).toBeInTheDocument();
    expect(screen.getByText("#YOLOv8")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to projects/i })).toHaveAttribute(
      "href",
      "/#projects",
    );
    expect(screen.getByRole("link", { name: /live project/i })).toHaveAttribute(
      "href",
      "https://wildlife.example.com",
    );
    expect(screen.getByRole("link", { name: /source code/i })).toHaveAttribute(
      "href",
      "https://github.com/mujakayadan/wildlife",
    );
  });

  it("renders a not-found state for an unknown slug", () => {
    render(
      <MemoryRouter initialEntries={["/projects/does-not-exist"]}>
        <Routes>
          <Route path="/projects/:slug" element={<ProjectDetail />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: /project not found/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /browse all projects/i })).toHaveAttribute(
      "href",
      "/#projects",
    );
  });
});
