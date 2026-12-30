import fs from "node:fs";
import path from "node:path";
import katex from "katex";
import { describe, expect, it } from "vitest";
import { importedPapers } from "../src/generated/papers.ts";

const PUBLIC_DIR = path.resolve(process.cwd(), "public");

function stripCodeAndMath(text) {
  return text
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`[^`\n]+`/g, "")
    .replace(/\$\$[\s\S]*?\$\$/g, "")
    .replace(/(?<!\\)\$(?:\\.|[^$\\\n])+?(?<!\\)\$/g, "");
}

function collectMathExpressions(text) {
  const withoutCode = text.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]+`/g, "");
  const out = [];
  for (const match of withoutCode.matchAll(
    /\$\$([\s\S]*?)\$\$|(?<!\\)\$((?:\\.|[^$\\\n])+?)(?<!\\)\$/g,
  )) {
    if (match[1] !== undefined) {
      out.push({ tex: match[1], displayMode: true });
    } else if (match[2] !== undefined) {
      out.push({ tex: match[2], displayMode: false });
    }
  }
  return out;
}

describe("importedPapers rendering integrity", () => {
  it("preserves the chess example, results and downloads in the knockout paper", () => {
    const matches = importedPapers.filter((paper) => paper.slug === "llm-chess-knockout");
    expect(matches).toHaveLength(1);
    const [paper] = matches;
    const { markdown, pdfUrl } = paper.variants.en;
    expect(pdfUrl).toBe("/papers/llm-chess-knockout/main.pdf");
    expect(markdown).toContain("/papers/llm-chess-knockout/queen.png");
    expect(markdown).toContain("/papers/llm-chess-knockout/coverage.png");
    expect(markdown).toContain("10.Qxg4");
    expect(markdown.match(/^\| --- \|/gm)?.length).toBeGreaterThanOrEqual(4);
    expect(paper.citations.length).toBeGreaterThanOrEqual(2);
  });

  it("imports each optimization study with its own PDF, tables and illustrations", () => {
    const studies = [
      ["orbital-optimization-geometry", 8],
      ["symmetry-aware-residuals", 3],
      ["cross-minibatch-residual-steering", 2],
      ["temporal-residual-steering", 1],
      ["continuation-aware-steering", 1],
      ["residual-stability", 1],
    ];
    for (const [slug, count] of studies) {
      const matches = importedPapers.filter((p) => p.slug === slug);
      expect(matches, slug).toHaveLength(1);
      const [study] = matches;
      expect(study.repoUrl).toMatch(/\/physics-informed-optimization-geometry\/?$/);
      const { abstract, headings, markdown, pdfUrl } = study.variants.en;
      expect(abstract.length, slug).toBeGreaterThan(100);
      expect(headings.length, slug).toBeGreaterThan(2);
      expect(markdown, slug).toContain("| --- |");
      const figures = markdown.match(/!\[[^\]]+\]\(\/papers\/[^)]+\)/g) ?? [];
      expect(new Set(figures).size, slug).toBeGreaterThanOrEqual(count);
      if (slug === "residual-stability") {
        expect(pdfUrl).toBe(`/papers/${slug}/main.pdf`);
        expect(study.citations.length).toBeGreaterThan(0);
        for (const citation of study.citations) expect(citation.authors).not.toBe("Unknown");
      } else {
        expect(pdfUrl).toBe(`/papers/${slug}/manuscript.pdf`);
        expect(study.doi).toBeUndefined();
      }
    }
  });

  it("publishes the Plenum manuscript with its PDF, figures and usable citations", () => {
    const entries = importedPapers.filter((p) => p.slug === "plenum-evidence-exchange");
    expect(entries).toHaveLength(1);
    const [paper] = entries;
    expect(paper.variants.en.pdfUrl).toBe("/papers/plenum-evidence-exchange/main.pdf");
    const figures =
      paper.variants.en.markdown.match(
        /!\[[^\]]*\]\(\/papers\/plenum-evidence-exchange\/[^)]+\)/g,
      ) ?? [];
    expect(new Set(figures).size).toBeGreaterThanOrEqual(5);
    expect(paper.citations.length).toBeGreaterThanOrEqual(2);
    for (const citation of paper.citations) {
      expect(citation.venue).not.toContain("\\href");
    }
  });

  it("contains no unconverted LaTeX commands, leaked table specs, KaTeX errors, or missing assets", () => {
    expect(importedPapers.length).toBeGreaterThan(0);

    for (const paper of importedPapers) {
      for (const [lang, variant] of Object.entries(paper.variants)) {
        const label = `${paper.slug} (${lang})`;

        expect(variant.title.trim().length, `${label} title`).toBeGreaterThan(0);
        expect(variant.abstract.trim().length, `${label} abstract`).toBeGreaterThan(0);
        expect(variant.markdown.trim().length, `${label} markdown`).toBeGreaterThan(0);

        // 1. No unconverted LaTeX commands outside math and code spans
        const prose = stripCodeAndMath(
          `${variant.title}\n${variant.abstract}\n${variant.markdown}`,
        );
        const leftoverCmds = prose.match(/\\[A-Za-z@]+/g) ?? [];
        expect(leftoverCmds, `${label} unconverted LaTeX commands`).toEqual([]);
        expect(prose, `${label} @twocolumnfalse leak`).not.toContain("@twocolumnfalse");

        // 2. No leaked tabular column specs in Markdown table rows
        const tableLines = variant.markdown
          .split("\n")
          .filter((line) => line.trimStart().startsWith("|"));
        for (const row of tableLines) {
          expect(row, `${label} leaked >{} in table`).not.toContain(">{}");
          expect(row, `${label} leaked @{} in table`).not.toContain("@{}");
          expect(row, `${label} leaked p{width} in table`).not.toMatch(
            /p\{\d+(?:\.\d+)?(?:cm|mm|in|pt|em)\}/,
          );
        }

        // 3. All inline and display math must compile cleanly in KaTeX
        const mathItems = [
          ...collectMathExpressions(variant.abstract),
          ...collectMathExpressions(variant.markdown),
        ];
        for (const { tex, displayMode } of mathItems) {
          expect(
            () => katex.renderToString(tex, { displayMode, throwOnError: true }),
            `${label} KaTeX error in: ${tex.slice(0, 80)}`,
          ).not.toThrow();
        }

        // 4. All local paper image and PDF assets must exist under public/
        if (variant.pdfUrl) {
          const pdfPath = path.join(PUBLIC_DIR, variant.pdfUrl.replace(/^\//, ""));
          expect(fs.existsSync(pdfPath), `${label} missing PDF ${variant.pdfUrl}`).toBe(true);
        }
        for (const imgMatch of variant.markdown.matchAll(/!\[[^\]]*\]\((\/papers\/[^)]+)\)/g)) {
          const imgRel = imgMatch[1];
          if (!imgRel) continue;
          const imgPath = path.join(PUBLIC_DIR, imgRel.replace(/^\//, ""));
          expect(fs.existsSync(imgPath), `${label} missing figure ${imgRel}`).toBe(true);
        }
      }
    }
  });
});
