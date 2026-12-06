import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import Projects from "../components/Projects";

const longDescription =
  "This is a deliberately long project description that exceeds one hundred and sixty characters so that the standardized project card renders a Read more link to its detail page.";

const mockProjects = Array.from({ length: 8 }, (_, index) => ({
  name: `Project ${index + 1}`,
  description: index === 0 ? longDescription : `Description ${index + 1}`,
  tags: [{ name: "React", color: "blue-text-gradient" }],
  image: "/placeholder.png",
}));

vi.mock("../context/PortfolioContext", () => ({
  usePortfolio: () => ({
    projects: mockProjects,
  }),
}));

describe("Projects", () => {
  it("reveals more projects when Load More Projects is clicked", () => {
    render(
      <MemoryRouter>
        <Projects />
      </MemoryRouter>,
    );

    expect(screen.getByText("Project 6")).toBeInTheDocument();
    expect(screen.queryByText("Project 7")).not.toBeInTheDocument();

    const readMoreLinks = screen.getAllByRole("link", { name: /read more/i });
    expect(readMoreLinks).toHaveLength(1);
    expect(readMoreLinks[0]).toHaveAttribute("href", "/projects/project-1");

    fireEvent.click(screen.getByRole("button", { name: /load more projects/i }));

    expect(screen.getByText("Project 7")).toBeInTheDocument();
    expect(screen.getByText("Project 8")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /load more projects/i })).not.toBeInTheDocument();
  });
});
