import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { PortfolioView } from "../components/PortfolioView";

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
  beforeEach(() => history.replaceState(null, "", "/"));
  it("reveals long bullet lists three at a time in the timeline and sections", () => {
    const responsibilities = Array.from({ length: 8 }, (_, i) => `Achievement ${i + 1}`);
    const data = {
      ...sampleContent,
      work_experience: [{ ...sampleContent.work_experience[0], responsibilities }],
    };
    render(<PortfolioView initialData={data} featuredPapers={[]} paperCount={0} repos={[]} />);
    fireEvent.click(screen.getByText("Example Robotics"));
    expect(screen.getAllByText(/^Achievement/)).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: /Show 3 more/ }));
    expect(screen.getAllByText(/^Achievement/)).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: /Show 2 more/ }));
    expect(screen.getAllByText(/^Achievement/)).toHaveLength(8);
    fireEvent.click(screen.getByRole("button", { name: /Show fewer/ }));
    expect(screen.getAllByText(/^Achievement/)).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Sections" }));
    expect(screen.getAllByText(/^Achievement/)).toHaveLength(3);
  });
  it("visits a year and filters the default timeline", () => {
    render(
      <PortfolioView initialData={sampleContent} featuredPapers={[]} paperCount={0} repos={[]} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "2025" }));
    expect(screen.getByText("Example Robotics")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /^Work \d/ }));
    expect(screen.queryByText("YARBA")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "All years" }));
    expect(screen.getByText("YARBA")).toBeVisible();
  });
  it("renders work before research and keeps commands in a dialog", () => {
    const featuredPapers = [{ title: "Recent paper", href: "/papers/example", date: "2026" }];
    render(
      <PortfolioView
        paperCount={1}
        initialData={sampleContent}
        featuredPapers={featuredPapers}
        repos={sampleRepos}
      />,
    );

    expect(screen.getByRole("heading", { name: /Ada Lovelace/ })).toBeVisible();
    expect(screen.getByRole("button", { name: /Terminal/ })).toBeVisible();
    expect(screen.getByRole("link", { name: "Explore timeline" })).toHaveAttribute(
      "href",
      "#timeline",
    );
    expect(screen.getByRole("button", { name: "Timeline" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Sections" }));
    expect(screen.getByRole("link", { name: /Read archive/ })).toHaveAttribute("href", "/papers");
    expect(screen.getByText("Recent paper")).toBeVisible();
    expect(
      screen
        .getByRole("heading", { name: "Projects" })
        .compareDocumentPosition(screen.getByText("Recent paper")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    expect(screen.getByText("Work experience")).toBeVisible();
    expect(screen.getByText("Perception models for cabin monitoring.")).toBeInTheDocument();
    expect(screen.queryByText("Built distributed telemetry ingestion.")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Acme Systems/i }));
    expect(screen.getByText("Built distributed telemetry ingestion.")).toBeInTheDocument();

    fireEvent.click(screen.getByText("YARBA"));
    expect(screen.getByRole("link", { name: /Open project/ })).toHaveAttribute(
      "href",
      "https://example.com/yarba",
    );
    fireEvent.click(screen.getByText(/GitHub repositories/));
    expect(screen.getByText("portfolio")).toBeInTheDocument();
    expect(screen.getByText("MUJA//OS live control plane portfolio.")).toBeInTheDocument();
    expect(screen.getByText("27")).toBeInTheDocument();

    expect(screen.getByText("Example Institute of Technology")).toBeVisible();
    fireEvent.click(screen.getByText(/M.S. Computer Science/));
    expect(screen.getByText(/Machine Learning, Big Data/)).toBeVisible();
    expect(screen.getByText("Example Innovation Award")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Ml Systems/i }));
    expect(screen.getByText("PyTorch")).toBeVisible();
    expect(screen.getByRole("button", { name: /Open email draft/ })).toBeEnabled();
    expect(screen.getByText("ada@example.com")).toHaveAttribute("href", "mailto:ada@example.com");
  });

  it("renders gracefully with null YARBA content and a research fallback", () => {
    render(<PortfolioView paperCount={1} initialData={null} featuredPapers={[]} repos={[]} />);
    expect(screen.getAllByRole("link", { name: "Watch on YouTube" })).toHaveLength(2);

    expect(screen.getByRole("link", { name: "Read research" })).toHaveAttribute("href", "/papers");
    expect(screen.queryByLabelText("Live runtime telemetry")).not.toBeInTheDocument();
    expect(screen.queryByText(/GitHub repositories/)).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Work experience" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Contact" })).toBeInTheDocument();
    expect(screen.queryByText(/ada@example\.com/i)).not.toBeInTheDocument();
  });

  it("offers intro replay and searches project details outside the selection", () => {
    const projects = ["Alpha", "Beta", "Gamma", "Delta"].map((name, i) => ({
      ...sampleContent.projects[0],
      name,
      bullet_points: [i === 3 ? "Graph embeddings" : "Scheduling"],
    }));
    render(
      <PortfolioView
        initialData={{ ...sampleContent, projects }}
        repos={[]}
        featuredPapers={[]}
        paperCount={0}
      />,
    );
    expect(screen.getByRole("button", { name: /Replay intro/ })).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Sections" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "GRAPH" } });
    expect(screen.getByText("Delta")).toBeVisible();
    expect(screen.queryByText("Alpha")).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    expect(screen.getByText("Alpha")).toBeVisible();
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

    render(
      <PortfolioView
        paperCount={1}
        initialData={unsafeContent}
        featuredPapers={[]}
        repos={unsafeRepos}
      />,
    );

    fireEvent.click(screen.getByText("Unsafe Service"));
    expect(screen.queryByRole("link", { name: /Open project/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /bad-repo/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /GitHub/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /LinkedIn/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/ada@example\.com/i)).not.toBeInTheDocument();
  });
});
