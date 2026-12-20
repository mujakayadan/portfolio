import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PortfolioView } from "../components/PortfolioView";
import { allPublications } from "../data/publications";
import type { GithubRepo } from "../types/github";
import type { YarbaPortfolioContent } from "../types/yarba";

const sampleContent: YarbaPortfolioContent = {
  personal: {
    full_name: "Ada Lovelace",
    email: "ada@example.com",
    phone: "555-0100",
    linkedin: "https://www.linkedin.com/in/ada-lovelace/",
    github: "https://github.com/ada-lovelace",
    website: "https://example.com",
    profile_picture_url: null,
  },
  career_summary: {
    job_titles: ["AI/ML Engineer", "Software Engineer"],
    default_job_title: "AI/ML Engineer",
    default_summary: "Building production ML systems and open research.",
    years_of_experience: "4+",
  },
  life_story: null,
  work_experience: [
    {
      job_title: "AI/ML Engineer",
      company: "Example Robotics",
      location: "San Francisco, CA",
      time: "2025 - Present",
      responsibilities: ["Perception models for cabin monitoring."],
    },
    {
      job_title: "Software Engineer",
      company: "Acme Systems",
      location: "Austin, TX",
      time: "2023 - 2025",
      responsibilities: ["Built distributed telemetry ingestion."],
    },
  ],
  education: [
    {
      degree_type: "M.S.",
      degree: "Computer Science",
      university_name: "Example Institute of Technology",
      time: "2023 - 2025",
      location: "Boston, MA",
      gpa: "3.90",
      transcript: ["Machine Learning", "Big Data"],
    },
    {
      degree_type: "B.S.",
      degree: "Physics",
      university_name: "Sample State University",
      time: "2019 - 2022",
      location: "Portland, OR",
      gpa: "3.85",
      transcript: ["Quantum Mechanics"],
    },
  ],
  skills: [
    { category: "programming_languages", skills: ["Python", "TypeScript"] },
    { category: "ml_systems", skills: ["PyTorch", "ONNX"] },
  ],
  projects: [
    {
      name: "YARBA",
      bullet_points: ["AI resume and portfolio platform."],
      date: "2026",
      link: "https://example.com/yarba",
    },
  ],
  awards: [{ name: "Example Innovation Award", explanation: "Applied ML research." }],
  publications: [],
};

const sampleRepos: GithubRepo[] = [
  {
    name: "portfolio",
    description: "MUJA//OS live control plane portfolio.",
    html_url: "https://github.com/ada-lovelace/portfolio",
    language: "TypeScript",
    stargazers_count: 14,
    pushed_at: "2026-12-19T12:00:00Z",
    topics: ["astro", "react"],
    fork: false,
  },
  {
    name: "genoformer",
    description: "Cross-chip genomic transformer.",
    html_url: "https://github.com/ada-lovelace/genoformer",
    language: "Python",
    stargazers_count: 27,
    pushed_at: "2026-12-10T09:00:00Z",
    topics: ["pytorch", "genomics"],
    fork: false,
  },
];

describe("PortfolioView", () => {
  it("renders MUJA//OS control plane, facts telemetry without paper counts, and all section metaphors", () => {
    const featuredPapers = allPublications.filter((p) => p.kind === "paper");
    render(
      <PortfolioView
        initialData={sampleContent}
        featuredPapers={featuredPapers}
        repos={sampleRepos}
      />,
    );

    // Control plane hero + TerminalHero + derived telemetry (NO paper counts in hero)
    expect(screen.getByText("MUJA//OS // CONTROL PLANE")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Ada Lovelace" })).toBeInTheDocument();
    expect(screen.getByLabelText("Interactive terminal command")).toBeInTheDocument();

    const telemetry = screen.getByLabelText("Live runtime telemetry");
    expect(telemetry).toHaveTextContent("4+ yrs");
    expect(telemetry).toHaveTextContent("2 / 2");
    expect(telemetry).toHaveTextContent("2");
    expect(telemetry).toHaveTextContent("Python · TypeScript");
    expect(telemetry).not.toHaveTextContent(/paper|publication/i);

    // Ensure vanity paper count CTA copy is gone
    expect(screen.queryByText(/indexed publications online/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/publications →/i)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Read archive/i })).toHaveAttribute("href", "/papers");

    // Experience (git log --graph + expandable diff lines)
    expect(screen.getByText("$ git log --graph --stat")).toBeInTheDocument();
    expect(screen.getByText("Perception models for cabin monitoring.")).toBeInTheDocument();
    expect(screen.queryByText("Built distributed telemetry ingestion.")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Acme Systems/i }));
    expect(screen.getByText("Built distributed telemetry ingestion.")).toBeInTheDocument();

    // Projects (service registry + bespoke schematic + Live Repos panel)
    expect(screen.getByText("service.registry // live units")).toBeInTheDocument();
    expect(screen.getByText("SYS://YARBA.PIPELINE")).toBeInTheDocument();
    const schematicImg = screen.getByRole("img", { name: /YARBA/i });
    expect(schematicImg).toHaveAttribute("src", "/projects/yarba.svg");

    expect(screen.getByRole("heading", { name: "Live Repos" })).toBeInTheDocument();
    expect(screen.getByText("portfolio")).toBeInTheDocument();
    expect(screen.getByText("MUJA//OS live control plane portfolio.")).toBeInTheDocument();
    expect(screen.getByText("27")).toBeInTheDocument();

    // Education (training epochs loss curve) + Awards (achievement unlocked)
    expect(screen.getByText("training.epochs // loss curve")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Training epochs loss curve/i })).toBeInTheDocument();
    expect(screen.getByText("Achievement Unlocked")).toBeInTheDocument();
    expect(screen.getByText("Example Innovation Award")).toBeInTheDocument();

    // Skills (pnpm ls collapsible tree)
    expect(screen.getByText("$ pnpm ls --depth=1")).toBeInTheDocument();
    expect(screen.getByText("PyTorch")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Ml Systems/i }));
    expect(screen.queryByText("PyTorch")).not.toBeInTheDocument();

    // Contact (TCP handshake)
    expect(screen.getByText("tcp.connect // open channel")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send SYN" }));
    expect(screen.getByText(/tcp\.handshake \/\//i)).toBeInTheDocument();
    expect(
      screen.getByText("client -> control-plane [SYN] seq=0 target=direct.tcp"),
    ).toBeInTheDocument();
  });

  it("renders gracefully with null YARBA content and zero hard-coded personal facts", () => {
    render(<PortfolioView initialData={null} featuredPapers={[]} repos={[]} />);

    expect(screen.getByText("MUJA//OS // CONTROL PLANE")).toBeInTheDocument();
    expect(screen.queryByLabelText("Live runtime telemetry")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Live Repos" })).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Work Experience" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Contact" })).toBeInTheDocument();
    expect(screen.queryByText(/ada@example\.com/i)).not.toBeInTheDocument();
  });

  it("omits links with unsafe URLs or invalid email addresses", () => {
    const unsafeContent: YarbaPortfolioContent = {
      ...sampleContent,
      personal: {
        ...sampleContent.personal,
        email: "ada@example.com?subject=inject",
        github: "javascript:alert(1)",
        linkedin: "data:text/html,<script>alert(1)</script>",
      },
      projects: [
        {
          name: "Unsafe Service",
          bullet_points: ["Should hide invalid link."],
          date: "2026",
          link: "javascript:void(0)",
        },
      ],
    };
    const unsafeRepos: GithubRepo[] = [
      {
        name: "bad-repo",
        description: "Invalid URL scheme should be hidden.",
        html_url: "javascript:alert(2)",
        language: "TypeScript",
        stargazers_count: 1,
        pushed_at: "2026-12-19T12:00:00Z",
        topics: [],
        fork: false,
      },
    ];

    render(<PortfolioView initialData={unsafeContent} featuredPapers={[]} repos={unsafeRepos} />);

    expect(screen.queryByRole("link", { name: /Inspect service/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /bad-repo/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /GitHub/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /LinkedIn/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/ada@example\.com/i)).not.toBeInTheDocument();
  });
});
