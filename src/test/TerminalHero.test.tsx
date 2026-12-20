import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TerminalHero } from "../components/TerminalHero";
import type { GithubRepo } from "../types/github";
import type { YarbaPortfolioContent } from "../types/yarba";

const sampleContent: YarbaPortfolioContent = {
  personal: {
    full_name: "Ada Lovelace",
    email: "ada@example.com",
    phone: null,
    linkedin: "https://www.linkedin.com/in/ada-lovelace/",
    github: "https://github.com/adalovelace",
    website: "https://example.com",
    profile_picture_url: null,
  },
  career_summary: {
    job_titles: ["Staff ML Engineer", "Systems Engineer"],
    default_job_title: "Staff ML Engineer",
    default_summary: "Building low-latency inference control planes.",
    years_of_experience: "6+",
  },
  life_story: null,
  work_experience: [
    {
      job_title: "Staff ML Engineer",
      company: "Analytical Engines",
      location: "London",
      time: "2024 - Present",
      responsibilities: ["Owned inference scheduler.", "Cut p99 latency by 40%."],
    },
    {
      job_title: "Senior Engineer",
      company: "Babbage Labs",
      location: "Cambridge",
      time: "2021 - 2024",
      responsibilities: ["Built distributed feature store."],
    },
  ],
  education: [],
  skills: [
    { category: "languages", skills: ["Python", "TypeScript", "Rust"] },
    { category: "ml_systems", skills: ["PyTorch", "CUDA"] },
  ],
  projects: [
    {
      name: "ControlMesh",
      bullet_points: ["Zero-downtime model routing.", "Health probes every 5s."],
      date: "2026",
      link: "https://example.com/controlmesh",
    },
    {
      name: "TraceKit",
      bullet_points: ["OpenTelemetry span exporter."],
      date: "2025",
      link: null,
    },
  ],
  awards: [],
  publications: [],
};

const sampleRepos: GithubRepo[] = [
  {
    name: "control-mesh",
    description: "Model routing daemon",
    html_url: "https://github.com/adalovelace/control-mesh",
    language: "TypeScript",
    stargazers_count: 42,
    pushed_at: "2026-12-01T00:00:00Z",
    topics: ["routing"],
    fork: false,
  },
  {
    name: "tiny-fork",
    description: "Forked repo should stay hidden",
    html_url: "https://github.com/adalovelace/tiny-fork",
    language: "Shell",
    stargazers_count: 0,
    pushed_at: "2026-12-10T00:00:00Z",
    topics: [],
    fork: true,
  },
];

function runCommand(command: string) {
  const input = screen.getByLabelText("Interactive terminal command");
  fireEvent.change(input, { target: { value: command } });
  fireEvent.submit(input.closest("form") as HTMLFormElement);
}

describe("TerminalHero", () => {
  it("renders prompt, YARBA-driven boot line, and omits paper count from hero", () => {
    render(<TerminalHero content={sampleContent} repos={sampleRepos} paperCount={12} />);

    expect(screen.getAllByText(/muja@control-plane/i).length).toBeGreaterThan(0);
    expect(
      screen.getByText(/ONLINE \/\/ Ada Lovelace — Staff ML Engineer · 6\+ yrs/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/active: Staff ML Engineer @ Analytical Engines \[2024 - Present\]/),
    ).toBeInTheDocument();

    expect(screen.queryByText(/indexed publications/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/\b12\b/)).not.toBeInTheDocument();
    expect(screen.getByText("6+ yr")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
  });

  it("supports whoami, uptime, ps, git log, ls projects, cat, repos, skills, trace, and papers", () => {
    render(<TerminalHero content={sampleContent} repos={sampleRepos} paperCount={12} />);

    runCommand("whoami");
    expect(screen.getByText(/USER\s+:: Ada Lovelace/)).toBeInTheDocument();

    runCommand("uptime");
    expect(screen.getByText(/UPTIME\s+:: 6\+ years/)).toBeInTheDocument();
    expect(screen.getByText(/2 roles across 2 companies · 1 public repos/)).toBeInTheDocument();

    runCommand("ps");
    expect(
      screen.getByText(/1001\s+RUNNING\s+Staff ML Engineer\s+@Analytical Engines/),
    ).toBeInTheDocument();

    runCommand("git log");
    expect(
      screen.getByText(/commit [0-9a-f]{7}\s+Staff ML Engineer @ Analytical Engines/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/commit [0-9a-f]{7}\s+Senior Engineer @ Babbage Labs/),
    ).toBeInTheDocument();

    runCommand("ls projects");
    expect(screen.getByText(/PROJECTS \(2\):/)).toBeInTheDocument();

    runCommand("cat controlmesh");
    expect(screen.getByText(/\+ Zero-downtime model routing\./)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /https:\/\/example\.com\/controlmesh/ }),
    ).toBeInTheDocument();

    runCommand("repos");
    const repoLink = screen.getByRole("link", { name: /control-mesh \[TypeScript\] ★42/ });
    expect(repoLink).toHaveAttribute("href", "https://github.com/adalovelace/control-mesh");
    expect(screen.queryByText(/tiny-fork/)).not.toBeInTheDocument();

    runCommand("skills");
    expect(screen.getByText(/Ml Systems\s+:: PyTorch, CUDA/)).toBeInTheDocument();

    runCommand("trace");
    expect(screen.getByRole("link", { name: /\/system/ })).toHaveAttribute("href", "/system");

    runCommand("papers");
    expect(screen.getByText(/ARCHIVE\s+:: 12 research papers/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /\/papers/ })).toHaveAttribute("href", "/papers");
  });

  it("dispatches muja:call custom event from the call command and button", () => {
    const listener = vi.fn();
    window.addEventListener("muja:call", listener);

    render(<TerminalHero content={sampleContent} repos={sampleRepos} paperCount={12} />);
    runCommand("call");
    fireEvent.click(screen.getByRole("button", { name: "INIT_CALL" }));

    expect(listener).toHaveBeenCalledTimes(2);
    window.removeEventListener("muja:call", listener);
  });

  it("handles easter eggs sudo hire muja and rm -rf / plus clear", () => {
    const contact = document.createElement("section");
    contact.id = "contact";
    contact.scrollIntoView = vi.fn();
    document.body.appendChild(contact);

    render(<TerminalHero content={sampleContent} repos={sampleRepos} paperCount={12} />);

    runCommand("sudo hire muja");
    expect(contact.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth" });
    expect(screen.getByText(/password waived/i)).toBeInTheDocument();

    runCommand("rm -rf /");
    expect(screen.getByText(/immutable S3 behind CloudFront/i)).toBeInTheDocument();

    runCommand("clear");
    expect(screen.getByText(/Buffer cleared\./)).toBeInTheDocument();

    contact.remove();
  });

  it("renders a degraded snapshot state cleanly when content is null", () => {
    render(<TerminalHero content={null} repos={[]} paperCount={5} />);
    expect(
      screen.getByText(/DEGRADED \/\/ YARBA content snapshot unavailable\./),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Ada Lovelace/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\b5\b/)).not.toBeInTheDocument();
  });

  it("handles unknown commands, missing projects, bare cat, and command history arrows", () => {
    render(<TerminalHero content={sampleContent} repos={sampleRepos} paperCount={12} />);

    runCommand("cat");
    expect(screen.getByText(/usage: cat <project-name>/)).toBeInTheDocument();

    runCommand("cat nonexistent");
    expect(screen.getByText(/no such project\. try 'ls projects'\./)).toBeInTheDocument();

    runCommand("whoami");
    const input = screen.getByLabelText("Interactive terminal command") as HTMLInputElement;
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.value).toBe("whoami");
    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.value).toBe("cat nonexistent");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.value).toBe("whoami");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.value).toBe("");

    runCommand("wat");
    expect(screen.getByText(/sh: wat: command not found\./)).toBeInTheDocument();
  });

  it("sanitizes unsafe API-sourced URLs and protocol-relative avatars", () => {
    const unsafeContent: YarbaPortfolioContent = {
      ...sampleContent,
      personal: {
        ...sampleContent.personal,
        github: "javascript:alert(1)",
        linkedin: "data:text/html,hi",
        profile_picture_url: "//evil.example/avatar.png",
      },
      projects: [
        {
          name: "UnsafeProj",
          bullet_points: ["Tests URL sanitization."],
          date: "2026",
          link: "javascript:alert(2)",
        },
      ],
    };
    const unsafeRepos: GithubRepo[] = [
      {
        ...sampleRepos[0],
        name: "unsafe-repo",
        html_url: "javascript:alert(3)",
      },
    ];

    render(<TerminalHero content={unsafeContent} repos={unsafeRepos} paperCount={12} />);

    expect(screen.getByRole("img", { name: "Ada Lovelace" })).toHaveAttribute("src", "/logo.webp");
    expect(screen.queryByRole("link", { name: "GitHub" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "LinkedIn" })).not.toBeInTheDocument();

    runCommand("cat unsafeproj");
    expect(screen.getByText(/\+ Tests URL sanitization\./)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /javascript:/i })).not.toBeInTheDocument();

    runCommand("repos");
    expect(screen.getByText(/unsafe-repo \[TypeScript\] ★42/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /unsafe-repo/ })).not.toBeInTheDocument();
  });
});
