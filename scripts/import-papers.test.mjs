import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  convertInlineLatex,
  convertLatexDocument,
  convertTabularToMarkdown,
  extractTabularBody,
} from "./import-papers.mjs";

describe("extractTabularBody", () => {
  it("strips nested column specifications with >{\\raggedright\\arraybackslash}p{...}", () => {
    const tex = String.raw`
\centering
\begin{tabular}{@{}>{\raggedright\arraybackslash}p{2.7cm}>{\raggedright\arraybackslash}p{3.8cm}>{\raggedright\arraybackslash}p{3.8cm}>{\raggedright\arraybackslash}p{3.8cm}@{}}
\toprule
\textbf{Mechanism / Hypothesis} & \textbf{Supporting Clues} & \textbf{Counter-Evidence \& Gaps} & \textbf{Falsification / Decisive Test} \\
\midrule
Subglacial drainage & Radar profiles & Sparse coverage & Airborne sounding \\
\bottomrule
\end{tabular}
`;
    const body = extractTabularBody(tex);
    expect(body).not.toBeNull();
    const md = convertTabularToMarkdown(body);
    expect(md).toContain(
      "| **Mechanism / Hypothesis** | **Supporting Clues** | **Counter-Evidence & Gaps** | **Falsification / Decisive Test** |",
    );
    expect(md).not.toContain("p{2.7cm}");
    expect(md).not.toContain(">{}");
  });

  it("handles tabularx with width and nested column specs", () => {
    const tex = String.raw`
\begin{tabularx}{\textwidth}{@{}>{\raggedright\arraybackslash}p{2.5cm} X@{}}
\toprule
Arm & Description \\
\midrule
Arm A & Imputation \\
\bottomrule
\end{tabularx}
`;
    const body = extractTabularBody(tex);
    expect(body).not.toBeNull();
    const md = convertTabularToMarkdown(body);
    expect(md).toContain("| Arm | Description |");
    expect(md).toContain("| Arm A | Imputation |");
  });
});

describe("convertTabularToMarkdown", () => {
  it("expands multicolumn with nested braces and preserves column alignment", () => {
    const body = String.raw`
\hline
 & & \multicolumn{3}{c}{\textbf{Zero-Shot NYGC ($n=4{,}091$)}} & \multicolumn{3}{c}{\textbf{Scaled HGDP+1kG Val ($n=613$)}} \\
\textbf{Region} & \textbf{Split} & \textbf{$n$} & \textbf{Imp.\ $R^2$} & \textbf{Anc.\ Acc.} & \textbf{$n$} & \textbf{Imp.\ $R^2$} & \textbf{Anc.\ Acc.} \\
\hline
AFR & ID & 100 & 0.25 & 0.90 & 50 & 0.30 & 0.92 \\
\hline
`;
    const md = convertTabularToMarkdown(body);
    const lines = md.split("\n");
    expect(lines[0]).toBe(
      "|  |  | **Zero-Shot NYGC ($n=4{,}091$)** |  |  | **Scaled HGDP+1kG Val ($n=613$)** |  |  |",
    );
    expect(lines[1]).toBe("| --- | --- | --- | --- | --- | --- | --- | --- |");
    expect(lines[2]).toContain("| **Region** | **Split** |");
  });
});

describe("convertInlineLatex", () => {
  it("decodes LaTeX diacritics such as caron and acute accents", () => {
    expect(convertInlineLatex(String.raw`Ho\v{r}ava--Lifshitz and Painlev\'e`)).toBe(
      "Hořava–Lifshitz and Painlevé",
    );
  });
});

describe("convertLatexDocument", () => {
  it("strips twocolumn wrappers and converts theorems, proofs, align, eqref, and starred sections", () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "import-papers-test-"));
    const texPath = path.join(tmpDir, "main.tex");
    fs.writeFileSync(
      texPath,
      [
        "\\documentclass[11pt,twocolumn]{article}",
        "\\title{Sample Paper}",
        "\\begin{document}",
        "\\twocolumn[",
        "\\begin{@twocolumnfalse}",
        "\\maketitle",
        "\\begin{abstract}",
        "Analysis of Ho\\v{r}ava--Lifshitz gravity with ${[}G_4{]}=0$.",
        "\\end{abstract}",
        "\\vspace{1.2em}",
        "\\end{@twocolumnfalse}",
        "]",
        "\\section{Introduction}",
        "See Theorem~\\ref{thm:main} and Eq.~\\eqref{eq:action}.",
        "\\begin{theorem}[Main Result]",
        "\\label{thm:main}",
        "Let $x > 0$.",
        "\\begin{align}",
        "a &= b \\\\",
        "c &= d \\label{eq:action}",
        "\\end{align}",
        "\\end{theorem}",
        "\\begin{proof}",
        "Immediate.",
        "\\end{proof}",
        "\\section*{Acknowledgments}",
        "Thanks.",
        "\\end{document}",
      ].join("\n"),
      "utf8",
    );

    const doc = convertLatexDocument({
      texPath,
      baseDir: tmpDir,
      bibPath: path.join(tmpDir, "missing.bib"),
      slug: "sample-paper",
      figureSourceDir: tmpDir,
      figurePublicDir: path.join(tmpDir, "public"),
      pdfMap: null,
      paperMetadata: { fallbackTitle: "Sample Paper" },
    });

    expect(doc.abstract).toBe("Analysis of Hořava–Lifshitz gravity with ${[}G_4{]}=0$.");
    expect(doc.markdown).not.toContain("\\twocolumn");
    expect(doc.markdown).not.toContain("@twocolumnfalse");
    expect(doc.markdown).not.toContain("\\vspace");
    expect(doc.markdown).not.toContain("\\section*");
    expect(doc.markdown).toContain("See Theorem 1 and Eq. (1).");
    expect(doc.markdown).toContain("**Theorem 1 (Main Result).**");
    expect(doc.markdown).toContain("\\begin{aligned}");
    expect(doc.markdown).toContain("*Proof.* Immediate. $\\square$");
    expect(doc.markdown).toContain("## Acknowledgments");

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("handles nested formatting, math with & inside tabular cells, and forward refs", () => {
    const tableMd = convertTabularToMarkdown(
      String.raw`
\toprule
Matrix & Label \\
\midrule
$\begin{pmatrix} 1 & 0 \\ 0 & 1 \end{pmatrix}$ & \textbf{\emph{Identity}} \\
\bottomrule
`,
    );
    expect(tableMd).toContain(
      "| $\\begin{pmatrix} 1 & 0 \\\\ 0 & 1 \\end{pmatrix}$ | ***Identity*** |",
    );
  });
});
