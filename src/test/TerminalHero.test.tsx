import { describe, expect, it } from "vitest";
import { runCommand } from "../components/terminal/commands";
import { Editor, printable } from "../components/terminal/editor";
import { REVEAL_MS, sequence } from "../components/terminal/sequence";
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

const ctx = { content: sampleContent, repos: sampleRepos, paperCount: 12 };
const output = (cmd: string) =>
  runCommand(ctx, cmd)
    .map((line) => line.text)
    .join("\n");
describe("portfolio command interpreter", () => {
  it("resolves profile and skill queries", () => {
    expect(output("whoami")).toContain("Ada Lovelace");
    expect(output("uptime")).toContain("2 roles across 2 companies");
    expect(output("ps")).toContain("Staff ML Engineer");
    expect(output("git log")).toMatch(/commit [0-9a-f]{7} {2}Senior Engineer @ Babbage Labs/);
    expect(output("skills")).toContain("PyTorch, CUDA");
    expect(output("papers")).toContain("12 research papers");
    expect(runCommand(ctx, "trace").at(-1)?.href).toBe("/system");
  });
  it("filters projects and public repositories", () => {
    expect(output("ls projects")).toContain("PROJECTS (2)");
    expect(output("cat controlmesh")).toContain("Zero-downtime model routing.");
    expect(runCommand(ctx, "cat mesh").at(-1)?.href).toBe("https://example.com/controlmesh");
    expect(output("repos")).not.toContain("tiny-fork");
    expect(runCommand(ctx, "repos").at(-1)?.href).toBe(sampleRepos[0].html_url);
    expect(output("grep p99")).toContain("work/Analytical Engines");
    expect(output("grep opentelemetry")).toContain("projects/TraceKit");
    expect(output("grep .*")).toContain("No matches");
  });
  it("rejects untrusted schemes and control sequences", () => {
    const data = {
      ...ctx,
      content: {
        ...sampleContent,
        personal: {
          ...sampleContent.personal,
          github: "javascript:alert(1)",
          linkedin: "data:text/html,x",
        },
        projects: [{ ...sampleContent.projects[0], link: "javascript:alert(1)" }],
      },
      repos: [{ ...sampleRepos[0], html_url: "javascript:bad" }],
    };
    for (const cmd of ["whoami", "repos", "cat mesh"])
      expect(runCommand(data, cmd).some((line) => line.href)).toBe(false);
    expect(printable("a\x1b]8;;bad\x07\x9b")).toBe("a]8;;bad");
  });
  it("handles missing data and unknown commands", () => {
    expect(runCommand({ ...ctx, content: null }, "whoami")[0].tone).toBe("error");
    expect(output("cat")).toContain("usage:");
    expect(output("cat nope")).toContain("no such project");
    expect(output("wat")).toContain("command not found");
    expect(output("rm -rf /")).toContain("immutable");
    expect(runCommand(ctx, "sudo hire muja")[0].href).toBe("#contact");
  });
  it("lets visitors edit commands and recover a draft after browsing history", () => {
    const editor = new Editor();
    editor.input("whoai");
    editor.input("\x1b[D");
    editor.input("m");
    expect(editor.accept()).toBe("whoami");
    editor.input("ps");
    editor.accept();
    editor.input("dr");
    editor.input("\x1b[A");
    expect(editor.value).toBe("ps");
    editor.input("\x1b[A");
    expect(editor.value).toBe("whoami");
    editor.input("\x1b[B");
    editor.input("\x1b[B");
    expect(editor.value).toBe("dr");
    editor.input("aft\ncall");
    expect(editor.value).toBe("draft call");
  });
  it("fits the full recovery and reveal into ten seconds on narrow and wide terminals", () => {
    for (const alternate of [true, false]) {
      const script = sequence(ctx, alternate, alternate ? 46 : 120);
      const text = script.events.map((e) => e.text).join("");
      expect(text.includes("cut -c16-")).toBe(alternate);
      expect(text).toContain("2 roles, 2 projects");
      expect(text).toContain("12 papers indexed");
      expect(text).toContain("200 OK");
      const error = script.events.find((e) => e.text.includes("\x1b[91mHTTP/2 502"));
      const adminIndex = script.events.findIndex((e) =>
        e.text.includes("Don't worry, Muja is here."),
      );
      const admin = script.events[adminIndex];
      expect(error).toBeDefined();
      expect(admin?.at).toBeGreaterThan(error?.at ?? Infinity);
      expect(admin?.text).toContain("admin@local");
      expect(script.events[adminIndex + 1].at - admin.at).toBe(2000);
      expect(text.indexOf("admin@local")).toBeLessThan(text.indexOf("ssh muja@edge"));
      const partition = alternate ? "2c1a930f-02" : "54e2b718-02";
      const stages = [
        "ssh muja@edge",
        "tail -16 vm/ttyS0.log",
        "Cannot open root device",
        partition,
        "\x1b[91mKernel panic",
        "mount_root_generic",
        `make restart ROOT=PARTUUID=${partition}`,
        "qemu-system-x86_64",
        "VFS: Mounted root",
        "make -j4 publish",
        "200 OK",
      ];
      let last = -1;
      for (const stage of stages) {
        const index = text.indexOf(stage);
        expect(index, stage).toBeGreaterThan(last);
        last = index;
      }
      expect(text).not.toContain("git revert");
      expect(script.duration + REVEAL_MS).toBe(10_000);
      const times = script.events.map((event) => event.at);
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect(times.at(-1)).toBe(script.duration - 600);
    }
  });
});
