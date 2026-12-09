import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import Navbar from "../components/Navbar";
import { PortfolioProvider } from "../context/PortfolioContext";

describe("Navbar", () => {
  it("renders navigation links with href anchors on the home route", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <PortfolioProvider>
          <Navbar />
        </PortfolioProvider>
      </MemoryRouter>,
    );

    const aboutLinks = screen.getAllByRole("link", { name: "About" });
    expect(aboutLinks[0]).toHaveAttribute("href", "#about");

    const contactLinks = screen.getAllByRole("link", { name: "Contact" });
    expect(contactLinks[0]).toHaveAttribute("href", "#contact");

    const blogLinks = screen.getAllByRole("link", { name: "Blog" });
    expect(blogLinks[0]).toHaveAttribute("href", "https://blog.mujakayadan.com");
    expect(blogLinks[0].className).toContain("rounded-full");

    expect(screen.getByRole("button", { name: /open navigation menu/i })).toBeInTheDocument();
  });

  it("prefixes section anchors with / on nested project routes", () => {
    render(
      <MemoryRouter initialEntries={["/projects/demo-project"]}>
        <PortfolioProvider>
          <Navbar />
        </PortfolioProvider>
      </MemoryRouter>,
    );

    const aboutLinks = screen.getAllByRole("link", { name: "About" });
    expect(aboutLinks[0]).toHaveAttribute("href", "/#about");

    const projectsLinks = screen.getAllByRole("link", { name: "Projects" });
    expect(projectsLinks[0]).toHaveAttribute("href", "/#projects");
  });
});
