import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PortfolioView } from "../components/PortfolioView";
import { allPublications } from "../data/publications";
import type { YarbaPortfolioContent } from "../types/yarba";

const sampleContent: YarbaPortfolioContent = {
  personal: {
    full_name: "Muja Kayadan",
    email: "mujakayadan@outlook.com",
    phone: "641-233-9607",
    linkedin: "https://www.linkedin.com/in/muja-kayadan/",
    github: "https://github.com/mujakayadan",
    website: "https://mujakayadan.com",
    profile_picture_url: null,
  },
  career_summary: {
    job_titles: ["AI/ML Engineer", "Software Engineer"],
    default_job_title: "Software Engineer",
    default_summary: "Building production ML systems and open research.",
    years_of_experience: "4+",
  },
  life_story: null,
  work_experience: [
    {
      job_title: "AI/ML Engineer",
      company: "Tesla",
      location: "Palo Alto, CA",
      time: "2025 - Present",
      responsibilities: ["Perception models for cabin monitoring."],
    },
  ],
  education: [
    {
      degree_type: "M.S.",
      degree: "Computer Science",
      university_name: "Maharishi International University",
      time: "2023 - 2025",
      location: "Fairfield, IA",
      gpa: "3.83",
      transcript: ["Machine Learning", "Big Data"],
    },
  ],
  skills: [{ category: "programming_languages", skills: ["Python", "TypeScript"] }],
  projects: [
    {
      name: "YARBA",
      bullet_points: ["AI resume and portfolio platform."],
      date: "2026",
      link: "https://www.yarba.app",
    },
  ],
  awards: [{ name: "TUBITAK Regional Award", explanation: "Egg sexing research." }],
  publications: [],
};

describe("PortfolioView", () => {
  it("renders YARBA sections, sci-fi hero, schematics, and arcade immediately without a loading gate", () => {
    const featuredPapers = allPublications.filter((p) => p.kind === "paper");
    render(<PortfolioView initialData={sampleContent} featuredPapers={featuredPapers} />);

    // 01 // System Profile + TerminalHero
    expect(screen.getByText("01 // SYSTEM PROFILE")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Muja Kayadan" })).toBeInTheDocument();
    expect(screen.getByText("AI/ML Engineer · Software Engineer")).toBeInTheDocument();
    expect(screen.getByLabelText("Interactive terminal command")).toBeInTheDocument();

    // 02 // Selected Research
    expect(screen.getByText("02 // SELECTED RESEARCH")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Selected Papers" })).toBeInTheDocument();

    // 03 // Production Telemetry
    expect(screen.getByText("03 // PRODUCTION TELEMETRY")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Work Experience" })).toBeInTheDocument();
    expect(screen.getByText("Tesla · Palo Alto, CA")).toBeInTheDocument();

    // 04 // Engineered Systems + projectAssets schematic & codeTag
    expect(screen.getByText("04 // ENGINEERED SYSTEMS")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Projects" })).toBeInTheDocument();
    expect(screen.getByText("SYS://YARBA.PIPELINE")).toBeInTheDocument();
    const schematicImg = screen.getByRole("img", { name: /YARBA/i });
    expect(schematicImg).toHaveAttribute("src", "/projects/yarba.svg");

    // 05 // Interactive CS Lab (embedded ArcadeSection)
    expect(screen.getByText("05 // INTERACTIVE CS LAB")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Interactive CS Lab" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Beat Dijkstra/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /BST Lab/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Benchmark Muja/i })).toBeInTheDocument();

    // 06 // Academic & Honors + 07 // Open Channel
    expect(screen.getByText("06 // ACADEMIC & HONORS")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Education" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Awards" })).toBeInTheDocument();
    expect(screen.getByText("07 // OPEN CHANNEL")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Contact" })).toBeInTheDocument();
  });
});
