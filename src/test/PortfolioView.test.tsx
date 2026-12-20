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
  it("renders YARBA sections and featured papers immediately without a loading gate", () => {
    const featuredPapers = allPublications.filter((p) => p.kind === "paper");
    render(<PortfolioView initialData={sampleContent} featuredPapers={featuredPapers} />);

    expect(screen.getByRole("heading", { name: "Muja Kayadan" })).toBeInTheDocument();
    expect(screen.getByText("AI/ML Engineer · Software Engineer")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Work Experience" })).toBeInTheDocument();
    expect(screen.getByText("Tesla · Palo Alto, CA")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Projects" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Education" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Awards" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Selected Papers" })).toBeInTheDocument();
  });
});
