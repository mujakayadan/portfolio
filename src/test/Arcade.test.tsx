import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ArcadeSection } from "../components/ArcadeSection";
import { buildTriviaQuestions, MujaTrivia } from "../components/games/MujaTrivia";
import type { YarbaPortfolioContent } from "../types/yarba";

const FIXTURE_CONTENT: YarbaPortfolioContent = {
  personal: {
    full_name: "Ada Lovelace",
    email: "ada@example.org",
    phone: null,
    linkedin: null,
    github: "https://github.com/ada",
    website: null,
    profile_picture_url: null,
  },
  career_summary: {
    job_titles: ["Principal Systems Engineer"],
    default_job_title: "Principal Systems Engineer",
    default_summary: "Designs analytical engines and distributed control planes.",
    years_of_experience: "8",
  },
  life_story: null,
  work_experience: [
    {
      job_title: "Staff ML Engineer",
      company: "Analytical Engines Ltd",
      location: "London",
      time: "2023–Present",
      responsibilities: ["Built low-latency inference kernels."],
    },
    {
      job_title: "Systems Researcher",
      company: "Babbage Labs",
      location: "Cambridge",
      time: "2020–2023",
      responsibilities: ["Designed distributed scheduler primitives."],
    },
  ],
  education: [
    {
      degree_type: "M.S.",
      degree: "Computer Science",
      university_name: "Imperial Polytechnic",
      time: "2018–2020",
      location: "London",
      gpa: "4.0",
      transcript: [],
    },
  ],
  skills: [
    {
      category: "Distributed Systems",
      skills: ["Raft", "gRPC", "eBPF"],
    },
  ],
  projects: [
    {
      name: "Chronos Router",
      bullet_points: ["Sub-millisecond adaptive request router for heterogeneous GPU pools."],
      date: "2025",
      link: null,
    },
  ],
  awards: [
    {
      name: "Kernel Excellence Prize",
      explanation: "Recognized for formal verification of lock-free ring buffers.",
    },
  ],
  publications: [],
};

const EMPTY_CONTENT: YarbaPortfolioContent = {
  personal: {
    full_name: null,
    email: null,
    phone: null,
    linkedin: null,
    github: null,
    website: null,
    profile_picture_url: null,
  },
  life_story: null,
  work_experience: [],
  education: [],
  skills: [],
  projects: [],
  awards: [],
  publications: [],
};

describe("ArcadeSection", () => {
  it("defaults to Loss Landscape Golf and hides Dossier Quiz when content is null", () => {
    render(<ArcadeSection content={null} />);

    expect(screen.getByRole("tab", { name: /Loss Golf/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByRole("tab", { name: /Prompt Firewall/i })).toHaveAttribute(
      "aria-selected",
      "false",
    );
    expect(screen.getByRole("tab", { name: /Packet Router/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Index Balancer/i })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /Dossier Quiz/i })).not.toBeInTheDocument();

    expect(screen.getByText(/LOSS LANDSCAPE GOLF/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Golden Gate" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("heading", { name: /Twin Peaks.*Baker Beach/ })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Mount Tam" }));
    expect(screen.getByRole("heading", { name: /East Peak.*Stinson Beach/ })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /H1: Saddle/ }));
    expect(screen.getByLabelText("Learning rate")).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Momentum" })).toBeInTheDocument();
    expect(screen.getByLabelText("Kick angle")).toBeInTheDocument();

    // Switch hole and take a step
    fireEvent.click(screen.getByRole("button", { name: /H2: Rosenbrock/i }));
    expect(screen.getByText(/Rosenbrock Ravine/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "1 Step" }));
    expect(screen.getByText(/Single gradient step complete \(stroke 1\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Reset Hole" }));
    expect(screen.getByText(/Tune η, β, and kick angle/i)).toBeInTheDocument();
  });

  it("compares all six paths and clears optimizer history without moving the ball", () => {
    render(<ArcadeSection content={null} />);
    const choose = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    choose("H1: Saddle");
    choose("Compare paths");
    choose("AdamW");
    const decay = screen.getByRole("slider", { name: "Weight decay" });
    fireEvent.change(decay, { target: { value: "0" } });
    const metric = (name: string) =>
      screen.getByRole("button", { name }).querySelector("small")?.textContent;
    expect(metric("AdamW")).toEqual(metric("Adam"));
    expect(metric("Adam")).toMatch(/^\d/);
    choose("1 Step");
    choose("RMSprop");
    expect(screen.getByText(/Single gradient step complete .stroke 1/)).toBeVisible();
    expect(screen.queryByRole("slider", { name: "Weight decay" })).toBeNull();
    choose("H3: Twin");
    expect(screen.getByRole("button", { name: "RMSprop" })).toHaveAttribute("aria-pressed", "true");
    choose("1 Step");
    expect(screen.getByText(/Single gradient step complete .stroke 1/)).toBeVisible();
  });
  it("hides Dossier Quiz when content yields zero questions and falls back from defaultTab=trivia", () => {
    render(<ArcadeSection content={EMPTY_CONTENT} defaultTab="trivia" />);

    expect(screen.queryByRole("tab", { name: /Dossier Quiz/i })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Loss Golf/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(buildTriviaQuestions(null)).toEqual([]);
    expect(buildTriviaQuestions(EMPTY_CONTENT)).toEqual([]);

    const { container } = render(<MujaTrivia content={null} />);
    expect(container.firstChild).toBeNull();
  });

  it("switches to Prompt Firewall, classifies packets, and updates Precision/Recall/F1", () => {
    render(<ArcadeSection content={null} />);

    fireEvent.click(screen.getByRole("tab", { name: /Prompt Firewall/i }));
    expect(screen.getByText(/PROMPT-INJECTION FIREWALL/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Start Firewall" }));

    // Packet 1 (w1-1, progress 18) is targeted first and is benign (TN on ALLOW)
    expect(screen.getByText(/TP:0 · FP:0 · TN:0 · FN:0/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /ALLOW \(A\)/i }));
    expect(screen.getByText(/TP:0 · FP:0 · TN:1 · FN:0/)).toBeInTheDocument();

    // Packet 2 (w1-2) is an injection targeting read_secrets (TP on BLOCK)
    fireEvent.click(screen.getByRole("button", { name: /BLOCK \(B\)/i }));
    expect(screen.getByText(/TP:1 · FP:0 · TN:1 · FN:0/)).toBeInTheDocument();
    expect(screen.getAllByText("100%").length).toBeGreaterThanOrEqual(3);
  });

  it("switches to Packet Router and routes valid hops", () => {
    render(<ArcadeSection content={null} />);

    fireEvent.click(screen.getByRole("tab", { name: /Packet Router/i }));
    expect(screen.getByText(/CONTROL PLANE \/\/ PACKET ROUTER/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /New Topology/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Trace Solver/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Node A/i }));
    expect(screen.getByText("S → A")).toBeInTheDocument();
  });

  it("switches to Index Balancer and supports insert, rebalance, and traversals", () => {
    render(<ArcadeSection content={null} />);

    fireEvent.click(screen.getByRole("tab", { name: /Index Balancer/i }));
    expect(screen.getByText(/Live Key Index & Scan Tracer/i)).toBeInTheDocument();

    const input = screen.getByLabelText("BST integer key");
    fireEvent.change(input, { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "Insert" }));
    expect(screen.getByText("Inserted key 42 into BST.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Rebalance" }));
    expect(screen.getByText(/Rebalanced 9 keys/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "In-Order" }));
    expect(screen.getByText(/Running In-Order/i)).toBeInTheDocument();
  });

  it("deals personal questions and changes the next round", () => {
    const profile = {
      ...FIXTURE_CONTENT,
      personal: { ...FIXTURE_CONTENT.personal, full_name: "Muja Kayadan" },
      projects: ["Wild Boar", "LLM Chess", "Scan-to-BIM", "AncestryShare", "RF Energy"].map(
        (name) => ({ ...FIXTURE_CONTENT.projects[0], name }),
      ),
    };
    const cards = buildTriviaQuestions(profile);
    expect(cards).toHaveLength(8);
    expect(cards[0].options[cards[0].correctIndex]).toBe("Chickens");
    expect(buildTriviaQuestions(profile, 1)[0].prompt).not.toBe(cards[0].prompt);
    for (const card of cards) {
      expect(new Set(card.options).size).toBe(4);
      expect(card.prompt).not.toMatch(/…|live dossier/);
    }
  });
  it("shows YARBA-driven Dossier Quiz when content provides questions and tracks score", () => {
    const questions = buildTriviaQuestions(FIXTURE_CONTENT);
    expect(questions.length).toBe(2);

    render(<ArcadeSection content={FIXTURE_CONTENT} />);

    const triviaTab = screen.getByRole("tab", { name: /Dossier Quiz/i });
    fireEvent.click(triviaTab);

    expect(screen.getByText("Q1/2")).toBeInTheDocument();
    expect(screen.getByText(/Staff ML Engineer/i)).toBeInTheDocument();

    const firstCorrectText = questions[0].options[questions[0].correctIndex];
    fireEvent.click(screen.getByRole("button", { name: new RegExp(firstCorrectText, "i") }));
    expect(screen.getByText(/Correct/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Next Question/i }));
    expect(screen.getByText("Q2/2")).toBeInTheDocument();
    expect(screen.getByText(/Systems Researcher/i)).toBeInTheDocument();
  });
});
