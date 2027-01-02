import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseLatex } from "./latex-ast.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");

const MONARCHY_PAPER_DIR =
  process.env.MONARCHY_PAPER_DIR ?? path.resolve(repoRoot, "..", "monarchy-vs-democracy", "paper");
const GENOFORMER_PAPER_DIR =
  process.env.GENOFORMER_PAPER_DIR ?? path.resolve(repoRoot, "..", "genoformer", "paper");
const WILDLIFE_PAPER_DIR =
  process.env.WILDLIFE_PAPER_DIR ?? path.resolve(repoRoot, "..", "fairfield-wildlife", "paper");
const RF_PAPER_DIR =
  process.env.RF_PAPER_DIR ?? path.resolve(repoRoot, "..", "rf-energy-harvesting", "paper");
const PAPERS_DIR = process.env.PAPERS_DIR ?? path.resolve(repoRoot, "..", "papers", "papers");
const EGG_SEXING_PAPER1_DIR =
  process.env.EGG_SEXING_PAPER1_DIR ??
  path.resolve(repoRoot, "..", "egg-sexing", "papers", "paper1");
const EGG_SEXING_PAPER2_DIR =
  process.env.EGG_SEXING_PAPER2_DIR ??
  path.resolve(repoRoot, "..", "egg-sexing", "papers", "paper2");
const TOKU_PAPER_DIR =
  process.env.TOKU_PAPER_DIR ?? path.resolve(repoRoot, "..", "llm-token-economy", "paper");
const CINEMA_NARRATIVE_PAPER_DIR =
  process.env.CINEMA_NARRATIVE_PAPER_DIR ??
  path.resolve(repoRoot, "..", "cinema-narrative-gnn", "paper");
const SKILL_LORA_BENCH_PAPER_DIR =
  process.env.SKILL_LORA_BENCH_PAPER_DIR ??
  path.resolve(repoRoot, "..", "skill-lora-bench", "paper");

const CHESS_PAPER_DIR =
  process.env.CHESS_PAPER_DIR ??
  path.resolve(repoRoot, "..", "llm-chess-eval", "studies", "knockout", "paper");
const PLENUM_PAPER_DIR =
  process.env.PLENUM_PAPER_DIR ?? path.resolve(repoRoot, "..", "plenum", "paper");
const IDIOLECT_PAPER_DIR =
  process.env.IDIOLECT_PAPER_DIR ?? path.resolve(repoRoot, "..", "idiolect", "paper");
const OPTIMIZATION_PAPER_DIR =
  process.env.OPTIMIZATION_PAPER_DIR ??
  path.resolve(repoRoot, "..", "physics-informed-optimization-geometry", "paper");
const PUBLIC_PAPERS_DIR = path.join(repoRoot, "public", "papers");
const OUTPUT_FILE = path.join(repoRoot, "src", "generated", "papers.ts");

function getGitUpdatedAt(dir) {
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cs", "--", "."], {
      cwd: dir,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : undefined;
  } catch {
    return undefined;
  }
}

function extractDoiFromTex(texPath) {
  if (!fs.existsSync(texPath)) return undefined;
  const tex = fs.readFileSync(texPath, "utf8");
  const match = tex.match(/DOI:\s*(?:\\texttt\{)?(10\.\d{4,9}\/[^\s}]+)/i);
  return match?.[1];
}

function formatBibtexDoiLine(doi) {
  return doi ? `\n  doi = {${doi}},` : "";
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function stripComments(tex) {
  return tex.replace(/(?<!\\)%.*$/gm, "");
}

function findMatchingBrace(str, openIdx) {
  let depth = 0;
  for (let i = openIdx; i < str.length; i++) {
    const ch = str[i];
    if (ch === "\\" && i + 1 < str.length) {
      i++;
      continue;
    }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function extractCommandArg(str, cmdRegex) {
  const match = cmdRegex.exec(str);
  if (!match) return null;
  const braceStart = str.indexOf("{", match.index + match[0].length - 1);
  if (braceStart === -1) return null;
  const braceEnd = findMatchingBrace(str, braceStart);
  if (braceEnd === -1) return null;
  return str.slice(braceStart + 1, braceEnd);
}

function expandInputs(tex, baseDir, seen = new Set()) {
  return tex.replace(/\\input\{([^}]+)\}/g, (_match, rawPath) => {
    const rel = rawPath.endsWith(".tex") ? rawPath : `${rawPath}.tex`;
    const fullPath = path.resolve(baseDir, rel);
    if (seen.has(fullPath) || !fs.existsSync(fullPath)) {
      return "";
    }
    seen.add(fullPath);
    const content = stripComments(fs.readFileSync(fullPath, "utf8"));
    return expandInputs(content, baseDir, seen);
  });
}

function extractAndExpandMacros(tex) {
  const macros = new Map();
  let cleaned = tex.replace(
    /\\(?:re)?newcommand\{\\([A-Za-z0-9]+)\}\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/g,
    (_m, name, val) => {
      macros.set(name, val);
      return "";
    },
  );
  for (const [name, val] of macros.entries()) {
    const re = new RegExp(`\\\\${name}(?:\\{\\}|(?![A-Za-z@]))`, "g");
    cleaned = cleaned.replace(re, val);
  }
  return cleaned;
}

function parseBibtex(bibPath) {
  if (!fs.existsSync(bibPath)) return new Map();
  const raw = fs.readFileSync(bibPath, "utf8");
  const entries = new Map();
  let i = 0;
  while (i < raw.length) {
    const at = raw.indexOf("@", i);
    if (at === -1) break;
    const brace = raw.indexOf("{", at);
    if (brace === -1) break;
    const end = findMatchingBrace(raw, brace);
    if (end === -1) break;
    const body = raw.slice(brace + 1, end);
    const comma = body.indexOf(",");
    if (comma !== -1) {
      const key = body.slice(0, comma).trim();
      const fieldsStr = body.slice(comma + 1);
      const fields = {};
      let j = 0;
      while (j < fieldsStr.length) {
        while (j < fieldsStr.length && /[\s,]/.test(fieldsStr[j])) j++;
        const eq = fieldsStr.indexOf("=", j);
        if (eq === -1) break;
        const fieldName = fieldsStr.slice(j, eq).trim().toLowerCase();
        j = eq + 1;
        while (j < fieldsStr.length && /\s/.test(fieldsStr[j])) j++;
        let value = "";
        if (fieldsStr[j] === "{") {
          const close = findMatchingBrace(fieldsStr, j);
          if (close === -1) break;
          value = fieldsStr.slice(j + 1, close);
          j = close + 1;
        } else if (fieldsStr[j] === '"') {
          let close = j + 1;
          while (close < fieldsStr.length && fieldsStr[close] !== '"') {
            if (fieldsStr[close] === "\\") close++;
            close++;
          }
          value = fieldsStr.slice(j + 1, close);
          j = close + 1;
        } else {
          const nextComma = fieldsStr.indexOf(",", j);
          value =
            nextComma === -1 ? fieldsStr.slice(j).trim() : fieldsStr.slice(j, nextComma).trim();
          j = nextComma === -1 ? fieldsStr.length : nextComma + 1;
        }
        fields[fieldName] = value.replace(/\s+/g, " ").trim();
      }
      entries.set(key, fields);
    }
    i = end + 1;
  }
  return entries;
}

function cleanBibField(val = "") {
  return val
    .replace(/\{\\c\s*S\}|\\c\{S\}|\\cS\b/g, "Ş")
    .replace(/\{\\c\s*s\}|\\c\{s\}|\\cs\b/g, "ş")
    .replace(/\{\\l\}|\\l\b/g, "ł")
    .replace(/\{\\L\}|\\L\b/g, "Ł")
    .replace(/\{([^{}]*)\}/g, "$1")
    .replace(/\\&/g, "&")
    .replace(/--/g, "–")
    .replace(/\\textit\{([^}]*)\}/g, "$1")
    .replace(/\\emph\{([^}]*)\}/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function slugifyHeading(text, seenIds) {
  const normalized = text
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/İ/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
  const base =
    normalized
      .toLowerCase()
      .replace(/`[^`]*`/g, (m) => m.slice(1, -1))
      .replace(/\$[^$]*\$/g, "")
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-") || "section";
  const count = seenIds.get(base) ?? 0;
  seenIds.set(base, count + 1);
  return count === 0 ? base : `${base}-${count + 1}`;
}

const LATEX_ACCENT_COMBINING = {
  "'": "\u0301",
  "`": "\u0300",
  "^": "\u0302",
  '"': "\u0308",
  "~": "\u0303",
  "=": "\u0304",
  ".": "\u0307",
  u: "\u0306",
  v: "\u030C",
  c: "\u0327",
  H: "\u030B",
  r: "\u030A",
};

const THEOREM_LABELS = {
  theorem: "Theorem",
  proposition: "Proposition",
  lemma: "Lemma",
  corollary: "Corollary",
  definition: "Definition",
  remark: "Remark",
};

const IGNORED_COMMANDS = new Set([
  "noindent",
  "centering",
  "raggedright",
  "arraybackslash",
  "small",
  "footnotesize",
  "scriptsize",
  "medskip",
  "bigskip",
  "smallskip",
  "hfill",
  "par",
  "vspace",
  "hspace",
  "begingroup",
  "endgroup",
  "clearpage",
  "newpage",
  "listoffigures",
  "listoftables",
  "maketitle",
  "bibliographystyle",
  "bibliography",
  "printbibliography",
  "title",
  "author",
  "date",
  "thanks",
  "renewcommand",
  "setlength",
  "label",
  "toprule",
  "midrule",
  "bottomrule",
  "cmidrule",
  "cline",
  "hline",
]);

function renderAccentNode(accent, ch) {
  const comb = LATEX_ACCENT_COMBINING[accent];
  return comb ? `${ch}${comb}`.normalize("NFC") : ch;
}

function renderEscapeNode(ch) {
  switch (ch) {
    case ",":
    case ";":
    case " ":
      return " ";
    case "!":
      return "";
    case "%":
    case "&":
    case "$":
    case "_":
    case "#":
    case "{":
    case "}":
      return ch;
    default:
      return /\s/.test(ch) ? " " : `\\${ch}`;
  }
}

function renderTextValue(val) {
  return val
    .replace(/~/g, " ")
    .replace(/---/g, "—")
    .replace(/--/g, "–")
    .replace(/(?<!`)``(?!`)/g, '"')
    .replace(/(?<!')''(?!')/g, '"');
}

function renderAstNodes(nodes, ctx) {
  let out = "";
  for (const node of nodes) {
    out += renderAstNode(node, ctx);
  }
  return out;
}

function renderAstNode(node, ctx) {
  const preserveMath = ctx.preserveMath ?? true;
  switch (node.type) {
    case "text":
      return renderTextValue(node.value);
    case "escape":
      return renderEscapeNode(node.char);
    case "accent":
      return renderAccentNode(node.accent, node.char);
    case "linebreak":
      return " ";
    case "group":
      return renderAstNodes(node.children, ctx);
    case "math": {
      if (!preserveMath) return node.raw;
      const normalized = node.raw.replace(/\\text\{--\}/g, "\\text{–}");
      return node.display ? `$$${normalized}$$` : `$${normalized}$`;
    }
    case "command": {
      const { name, optArgs, args } = node;
      if (IGNORED_COMMANDS.has(name)) return "";
      if (name === "newline") return " ";
      if (name === "textasciicircum") return "^";
      if (name === "textasciitilde") return "~";
      if (name === "textbf") {
        const inner = renderAstNodes(args[0]?.children ?? [], ctx);
        if (inner === "*Index Terms—*") return "**Index Terms:** ";
        return `**${inner}**`;
      }
      if (name === "emph" || name === "textit") {
        return `*${renderAstNodes(args[0]?.children ?? [], ctx)}*`;
      }
      if (name === "textsc" || name === "text" || name === "texorpdfstring") {
        return renderAstNodes(args[0]?.children ?? [], ctx);
      }
      if (name === "texttt") return `\`${renderAstNodes(args[0]?.children ?? [], ctx)}\``;
      if (name === "url") {
        const u = (args[0]?.raw ?? "").trim();
        return `[${u}](${u})`;
      }
      if (name === "href") {
        const u = (args[0]?.raw ?? "").trim();
        const label = renderAstNodes(args[1]?.children ?? [], ctx);
        return `[${label}](${u})`;
      }
      if (name === "ref") {
        const key = (args[0]?.raw ?? "").trim();
        return ctx.labelNumbers?.get(key) ?? key;
      }
      if (name === "eqref") {
        const key = (args[0]?.raw ?? "").trim();
        return `(${ctx.labelNumbers?.get(key) ?? key})`;
      }
      if (name === "cite" || name === "citep" || name === "citet") {
        if (!ctx.resolveCite) return node.raw;
        return ctx.resolveCite(args[0]?.raw ?? "");
      }
      if (name === "section" || name === "subsection" || name === "subsubsection") {
        const headingText = renderAstNodes(args[0]?.children ?? [], ctx)
          .replace(/\s+/g, " ")
          .trim();
        const hashes = name === "section" ? "##" : name === "subsection" ? "###" : "####";
        return `\n${hashes} ${headingText}\n`;
      }
      if (name === "paragraph" || name === "subparagraph") {
        const headingText = renderAstNodes(args[0]?.children ?? [], ctx)
          .replace(/\s+/g, " ")
          .trim();
        return `\n\n**${headingText}** `;
      }
      if (name === "twocolumn") {
        if (optArgs[0]) return renderAstNodes(optArgs[0].children, ctx);
        return "";
      }
      return node.raw;
    }
    case "environment":
      return renderEnvironmentNode(node, ctx);
    default:
      return "";
  }
}

function findDescendantNodes(nodes, predicate) {
  const matches = [];
  for (const node of nodes) {
    if (predicate(node)) matches.push(node);
    if (node.children?.length) matches.push(...findDescendantNodes(node.children, predicate));
    if (node.args?.length) {
      for (const arg of node.args) matches.push(...findDescendantNodes(arg.children, predicate));
    }
    if (node.optArgs?.length) {
      for (const opt of node.optArgs) matches.push(...findDescendantNodes(opt.children, predicate));
    }
  }
  return matches;
}

function renderEnvironmentNode(env, ctx) {
  const { name, optArgs, rawBody, children } = env;

  if (name === "abstract") return "";
  if (name === "@twocolumnfalse" || name === "center") {
    return renderAstNodes(children, ctx);
  }

  if (
    name === "equation" ||
    name === "equation*" ||
    name === "align" ||
    name === "align*" ||
    name === "multline" ||
    name === "multline*" ||
    name === "gather" ||
    name === "gather*"
  ) {
    const cleanMath = rawBody.replace(/\\label\{[^}]+\}/g, "").trim();
    if (name.startsWith("align")) {
      return `\n$$\n\\begin{aligned}\n${cleanMath}\n\\end{aligned}\n$$\n`;
    }
    if (name.startsWith("multline") || name.startsWith("gather")) {
      return `\n$$\n\\begin{gathered}\n${cleanMath}\n\\end{gathered}\n$$\n`;
    }
    return `\n$$\n${cleanMath}\n$$\n`;
  }

  if (name === "itemize" || name === "enumerate") {
    return `\n${renderListNodes(children, name === "enumerate", ctx)}\n`;
  }

  if (name in THEOREM_LABELS) {
    const num = ctx.envNumbers?.get(env) ?? 1;
    const heading = THEOREM_LABELS[name];
    const optText = optArgs[0] ? ` (${renderAstNodes(optArgs[0].children, ctx).trim()})` : "";
    const inner = renderAstNodes(children, ctx).trim();
    return `\n**${heading} ${num}${optText}.** ${inner}\n`;
  }

  if (name === "proof") {
    const label = optArgs[0] ? renderAstNodes(optArgs[0].children, ctx).trim() : "Proof";
    const inner = renderAstNodes(children, ctx).trim();
    return `\n*${label}.* ${inner} $\\square$\n`;
  }

  if (name === "figure" || name === "figure*") {
    const figNum = ctx.envNumbers?.get(env) ?? 1;
    const captionNode = findDescendantNodes(
      children,
      (n) => n.type === "command" && n.name === "caption",
    )[0];
    const caption = captionNode
      ? renderAstNodes(captionNode.args[0]?.children ?? [], ctx)
          .replace(/\s+/g, " ")
          .trim()
      : "";

    const forestNode = findDescendantNodes(
      children,
      (n) => n.type === "environment" && n.name === "forest",
    )[0];
    if (forestNode) {
      const treeText = convertForestToText(forestNode.rawBody);
      return `\n\`\`\`tree\n${treeText}\n\`\`\`\n\n*Figure ${figNum}: ${caption}*\n`;
    }

    const imgNode = findDescendantNodes(
      children,
      (n) => n.type === "command" && n.name === "includegraphics",
    )[0];
    if (imgNode && ctx.copyFigure) {
      const pngName = ctx.copyFigure(imgNode.args[0]?.raw ?? "");
      if (pngName) {
        const description = ctx.figureAlt?.[figNum - 1];
        if (
          description !== undefined &&
          (typeof description !== "string" || /[[\]\r\n]/.test(description))
        )
          throw new Error("Invalid figure description");
        const label = caption ? `Figure ${figNum}: ${caption}` : `Figure ${figNum}`;
        const image = `![${description ?? label}](/papers/${ctx.slug}/${pngName})`;
        return caption ? `\n${image}\n\n*${label}*\n` : `\n\n${image}\n\n`;
      }
    }
    return "";
  }

  if (name === "tabular") return `\n\n${convertTabularAstToMarkdown(rawBody, ctx)}\n\n`;

  if (name === "table" || name === "table*") {
    const tableNum = ctx.envNumbers?.get(env) ?? 1;
    const captionNode = findDescendantNodes(
      children,
      (n) => n.type === "command" && n.name === "caption",
    )[0];
    const caption = captionNode
      ? renderAstNodes(captionNode.args[0]?.children ?? [], ctx)
          .replace(/\s+/g, " ")
          .trim()
      : "";

    const tabularNode = findDescendantNodes(
      children,
      (n) =>
        n.type === "environment" &&
        (n.name === "tabular" || n.name === "tabular*" || n.name === "tabularx"),
    )[0];
    if (!tabularNode) return "";
    const mdTable = convertTabularAstToMarkdown(tabularNode.rawBody, ctx);
    return `\n*Table ${tableNum}: ${caption}*\n\n${mdTable}\n`;
  }

  return renderAstNodes(children, ctx);
}

export function convertInlineLatex(
  text,
  { preserveMath = true, resolveCite, labelNumbers, envNumbers } = {},
) {
  return renderAstNodes(parseLatex(text), {
    preserveMath,
    resolveCite,
    labelNumbers,
    envNumbers,
  });
}

export function extractTabularBody(tblBody) {
  const nodes = parseLatex(tblBody);
  const tabularNode = findDescendantNodes(
    nodes,
    (n) =>
      n.type === "environment" &&
      (n.name === "tabular" || n.name === "tabular*" || n.name === "tabularx"),
  )[0];
  return tabularNode ? tabularNode.rawBody : null;
}

function splitTabularRows(nodes) {
  const rows = [];
  let current = [];
  for (const node of nodes) {
    if (node.type === "linebreak") {
      rows.push(current);
      current = [];
      continue;
    }
    if (
      node.type === "command" &&
      (node.name === "toprule" ||
        node.name === "midrule" ||
        node.name === "bottomrule" ||
        node.name === "cmidrule" ||
        node.name === "cline" ||
        node.name === "hline")
    ) {
      continue;
    }
    current.push(node);
  }
  if (current.some((n) => n.type !== "text" || n.value.trim().length > 0)) {
    rows.push(current);
  }
  return rows;
}

function splitRowCells(rowNodes) {
  const cells = [];
  let current = [];
  for (const node of rowNodes) {
    if (node.type === "command" && node.name === "multicolumn") {
      const span = Number.parseInt((node.args[0]?.raw ?? "1").trim(), 10);
      const contentNodes = node.args[2]?.children ?? [];
      current.push(...contentNodes);
      if (Number.isFinite(span) && span > 1) {
        for (let k = 1; k < span; k++) {
          cells.push(current);
          current = [];
        }
      }
      continue;
    }
    if (node.type === "text" && node.value.includes("&")) {
      const parts = node.value.split("&");
      if (parts[0]) current.push({ type: "text", value: parts[0] });
      for (let p = 1; p < parts.length; p++) {
        cells.push(current);
        current = parts[p] ? [{ type: "text", value: parts[p] }] : [];
      }
      continue;
    }
    current.push(node);
  }
  cells.push(current);
  return cells;
}

function convertTabularAstToMarkdown(tabularBody, ctx = {}) {
  const nodes = parseLatex(tabularBody);
  const rawRows = splitTabularRows(nodes);
  if (rawRows.length === 0) return "";

  const rows = rawRows
    .map((rowNodes) =>
      splitRowCells(rowNodes).map((cellNodes) =>
        renderAstNodes(cellNodes, ctx).trim().replace(/\|/g, "\\|").replace(/\s+/g, " "),
      ),
    )
    .filter((cells) => cells.some((c) => c.length > 0));

  if (rows.length === 0) return "";

  const colCount = Math.max(...rows.map((r) => r.length));
  const normalizeRow = (r) => {
    const padded = [...r];
    while (padded.length < colCount) padded.push("");
    return `| ${padded.join(" | ")} |`;
  };

  const header = normalizeRow(rows[0]);
  const separator = `| ${Array(colCount).fill("---").join(" | ")} |`;
  const body = rows.slice(1).map(normalizeRow);
  return [header, separator, ...body].join("\n");
}

export function convertTabularToMarkdown(tabularBody) {
  return convertTabularAstToMarkdown(tabularBody, { preserveMath: true });
}

function convertForestToText(forestBody) {
  const lines = forestBody
    .split("\n")
    .map((l) => l.trim())
    .filter(
      (l) =>
        l &&
        !l.startsWith("for tree") &&
        !l.startsWith("draw,") &&
        !l.startsWith("edge=") &&
        !l.startsWith("l sep") &&
        !l.startsWith("grow=") &&
        !l.startsWith("parent anchor") &&
        l !== "}",
    );

  const out = [];
  let depth = -1;
  for (const line of lines) {
    for (let i = 0; i < line.length; i++) {
      if (line[i] === "[") {
        depth++;
        const rest = line.slice(i + 1);
        const label = rest
          .split(/[,[\]]/)[0]
          .replace(/\\\\/g, "")
          .trim();
        if (label) {
          const indent = "  ".repeat(Math.max(0, depth));
          out.push(`${indent}${depth === 0 ? "" : "├─ "}${label}`);
        }
      } else if (line[i] === "]") {
        depth--;
      }
    }
  }
  return out.join("\n");
}

function renderListNodes(children, ordered, ctx) {
  const items = [];
  let current = [];
  let seenItem = false;
  for (const node of children) {
    if (node.type === "command" && node.name === "item") {
      if (seenItem) items.push(current);
      current = [];
      seenItem = true;
      continue;
    }
    if (seenItem) current.push(node);
  }
  if (seenItem) items.push(current);

  return items
    .map((itemNodes, idx) => {
      const prefix = ordered ? `${idx + 1}. ` : "- ";
      const rendered = renderAstNodes(itemNodes, ctx)
        .replace(/\n{2,}/g, "\n\n")
        .trim();
      const lines = rendered.split("\n");
      const firstLine = lines[0]?.trim() ?? "";
      const rest = lines
        .slice(1)
        .map((l) => (l.trim() ? `  ${l.trim()}` : ""))
        .join("\n");
      return rest ? `${prefix}${firstLine}\n${rest}` : `${prefix}${firstLine}`;
    })
    .join("\n");
}

function collectAstLabels(nodes, state) {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.type === "command" && node.name === "twocolumn" && node.optArgs[0]) {
      collectAstLabels(node.optArgs[0].children, state);
      continue;
    }
    if (node.type === "command" && node.name === "section" && !node.star) {
      state.secCounter++;
      // Check immediate sibling or whitespace+label
      for (let j = i + 1; j < nodes.length; j++) {
        const sib = nodes[j];
        if (sib.type === "text" && /^\s*$/.test(sib.value)) continue;
        if (sib.type === "command" && sib.name === "label") {
          state.labelNumbers.set((sib.args[0]?.raw ?? "").trim(), String(state.secCounter));
        }
        break;
      }
      continue;
    }
    if (node.type === "environment") {
      if (node.name === "figure" || node.name === "figure*") {
        state.figCounter++;
        state.envNumbers.set(node, state.figCounter);
        const lbl = findDescendantNodes(
          node.children,
          (n) => n.type === "command" && n.name === "label",
        )[0];
        if (lbl) state.labelNumbers.set((lbl.args[0]?.raw ?? "").trim(), String(state.figCounter));
      } else if (node.name === "table" || node.name === "table*") {
        state.tableCounter++;
        state.envNumbers.set(node, state.tableCounter);
        const lbl = findDescendantNodes(
          node.children,
          (n) => n.type === "command" && n.name === "label",
        )[0];
        if (lbl)
          state.labelNumbers.set((lbl.args[0]?.raw ?? "").trim(), String(state.tableCounter));
      } else if (node.name in THEOREM_LABELS) {
        const next = (state.theoremCounters.get(node.name) ?? 0) + 1;
        state.theoremCounters.set(node.name, next);
        state.envNumbers.set(node, next);
        for (const child of node.children) {
          if (child.type === "text" && /^\s*$/.test(child.value)) continue;
          if (child.type === "command" && child.name === "label") {
            state.labelNumbers.set((child.args[0]?.raw ?? "").trim(), String(next));
          }
          break;
        }
      } else if (
        (node.name === "equation" ||
          node.name === "align" ||
          node.name === "multline" ||
          node.name === "gather") &&
        !node.name.endsWith("*")
      ) {
        const eqLabel = node.rawBody.match(/\\label\{([^}]+)\}/);
        if (eqLabel) {
          state.eqCounter++;
          state.labelNumbers.set(eqLabel[1].trim(), String(state.eqCounter));
        }
      }
      if (node.children?.length) {
        collectAstLabels(node.children, state);
      }
    }
  }
}

// In these short papers the title is a typeset block and diagrams are inline
// TikZ. The author exports matching, ordered figures alongside the manuscript.
function prepareGeometryManuscript(source) {
  const start = source.search(/\\(?:begin\{abstract\}|section\*\{Abstract\})/);
  if (start < 0) throw new Error("Missing optimization manuscript abstract");
  let figure = 0;
  const body = source
    .slice(start)
    .replace(
      /\\section\*\{Abstract\}([\s\S]*?)(?=\\section\{)/,
      "\\begin{abstract}$1\\end{abstract}\n",
    )
    .replace(
      /\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g,
      () => `\\begin{figure}\\includegraphics{figures/tikz-${++figure}.pdf}\\end{figure}`,
    )
    .replace(
      /^\\fig\{([\w-]+)\}\{[.\d]+\}\{(.+)\}$/gm,
      "\\begin{figure}\\includegraphics{figures/$1.pdf}\\caption{$2}\\end{figure}",
    )
    .replace(/\\captionof\{table\}/g, "\\textit")
    .replace(/\\tagline\{[^{}]*\\quad[^{}]*\}/g, "")
    .replace(/\\tagline\{/g, "\\subsection{")
    .replace(/\\norm\b\s*(\{(?:[^{}]|\{[^{}]*\})*\}|\\[a-zA-Z]+|\w)/g, "\\lVert $1\\rVert ")
    .replace(
      /\\ip\b\s*(\{(?:[^{}]|\{[^{}]*\})*\}|\\[a-zA-Z]+|\w)\s*(\{(?:[^{}]|\{[^{}]*\})*\}|\\[a-zA-Z]+|\w)/g,
      "\\langle $1,$2\\rangle ",
    );
  return `\\begin{document}\n${body}`;
}

export function convertLatexDocument({
  texPath,
  baseDir,
  bibPath,
  slug,
  figureSourceDir,
  figurePublicDir,
  pdfMap,
  paperMetadata,
}) {
  let raw = stripComments(fs.readFileSync(texPath, "utf8"));
  raw = expandInputs(raw, baseDir);
  raw = extractAndExpandMacros(raw);
  if (paperMetadata?.geometryManuscript) raw = prepareGeometryManuscript(raw);

  const rawTitle = extractCommandArg(raw, /\\title\{/) ?? paperMetadata.fallbackTitle;
  const title = convertInlineLatex(rawTitle.replace(/\\\\/g, " "), { preserveMath: false })
    .replace(/\*\*/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const abstractRaw = raw.match(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/)?.[1] ?? "";

  const docMatch = raw.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  const rawBody = docMatch ? docMatch[1] : raw;
  const ast = parseLatex(rawBody);

  const labelState = {
    labelNumbers: new Map(),
    envNumbers: new Map(),
    theoremCounters: new Map(),
    figCounter: 0,
    tableCounter: 0,
    secCounter: 0,
    eqCounter: 0,
  };
  collectAstLabels(ast, labelState);

  const bibEntries = parseBibtex(bibPath);
  const citedOrder = [];
  const citeNumberMap = new Map();

  const resolveCite = (keysRaw) => {
    const keys = keysRaw
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean);
    const links = keys.map((key) => {
      if (!citeNumberMap.has(key)) {
        const num = citedOrder.length + 1;
        citeNumberMap.set(key, num);
        citedOrder.push(key);
      }
      const n = citeNumberMap.get(key);
      return `[${n}](#ref-${n})`;
    });
    return `[${links.join(", ")}]`;
  };

  const abstract = convertInlineLatex(abstractRaw, {
    preserveMath: true,
    resolveCite,
    labelNumbers: labelState.labelNumbers,
    envNumbers: labelState.envNumbers,
  })
    .replace(/\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const copyFigure = (rawRef) => {
    const imgRef = rawRef.trim();
    if (!imgRef) return null;
    const baseName = path.basename(imgRef, path.extname(imgRef));
    const pngName = `${baseName}.png`;
    ensureDir(figurePublicDir);
    const destPng = path.join(figurePublicDir, pngName);

    const candidatePng = path.resolve(figureSourceDir, `${baseName}.png`);
    const candidatePdf = path.resolve(baseDir, path.extname(imgRef) ? imgRef : `${imgRef}.pdf`);
    if (fs.existsSync(candidatePng)) {
      fs.copyFileSync(candidatePng, destPng);
      return pngName;
    }
    if (fs.existsSync(candidatePdf) && candidatePdf.endsWith(".pdf")) {
      const outPrefix = path.join(figurePublicDir, baseName);
      execFileSync("pdftoppm", ["-png", "-r", "220", "-singlefile", candidatePdf, outPrefix]);
      return pngName;
    }
    return null;
  };

  const rendered = renderAstNodes(ast, {
    preserveMath: true,
    labelNumbers: labelState.labelNumbers,
    envNumbers: labelState.envNumbers,
    resolveCite,
    copyFigure,
    figureAlt: paperMetadata?.figureAlt,
    slug,
  });

  const markdown = rendered
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Extract headings for TOC (h2 and h3)
  const headings = [];
  const seenIds = new Map();
  for (const line of markdown.split("\n")) {
    const hMatch = line.match(/^(#{2,3})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = hMatch[2].trim();
      const id = slugifyHeading(text, seenIds);
      headings.push({ id, text, level });
    }
  }

  // Copy PDFs
  let pdfUrl;
  if (pdfMap) {
    ensureDir(figurePublicDir);
    const srcPdf = path.resolve(baseDir, pdfMap.source);
    const destPdf = path.join(figurePublicDir, pdfMap.dest);
    if (fs.existsSync(srcPdf)) {
      fs.copyFileSync(srcPdf, destPdf);
      pdfUrl = `/papers/${slug}/${pdfMap.dest}`;
    }
  }

  const citations = citedOrder.map((key) => {
    const entry = bibEntries.get(key) ?? {};
    const num = citeNumberMap.get(key);
    const venue = entry.journal ?? entry.booktitle ?? entry.publisher ?? entry.howpublished ?? "";
    const linkedVenue = /^\\href\{(https:\/\/[^{}\s]+)\}\{([^{}]+)\}$/.exec(venue);
    const url = entry.url ?? linkedVenue?.[1];
    return {
      number: num,
      key,
      authors: cleanBibField(entry.author ?? "Unknown"),
      title: cleanBibField(entry.title ?? key),
      venue: cleanBibField(linkedVenue?.[2] ?? venue),
      year: cleanBibField(entry.year ?? ""),
      ...(url ? { url } : {}),
    };
  });

  const wordCount = markdown.split(/\s+/).filter(Boolean).length;
  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 220));

  return {
    title,
    abstract,
    markdown,
    headings,
    readingTimeMinutes,
    pdfUrl,
    citations,
  };
}

function importMonorepoPapers(papersRoot, options) {
  if (!fs.existsSync(papersRoot)) return [];
  const entries = fs
    .readdirSync(papersRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  const results = [];
  for (const dirName of entries) {
    const paperDir = path.join(papersRoot, dirName);
    const metaPath = path.join(paperDir, "meta.json");
    if (!fs.existsSync(metaPath)) continue;

    results.push(importMetadataPaper(paperDir, dirName, options));
  }
  return results;
}

function importMetadataPaper(paperDir, dirName, { geometryPaper = false } = {}) {
  const meta = JSON.parse(fs.readFileSync(path.join(paperDir, "meta.json"), "utf8"));
  const slug = meta.slug ?? dirName;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) throw new Error("Invalid paper slug");
  for (const file of [meta.texFile, meta.pdfFile, meta.bibFile])
    if (file !== undefined && !/^[a-zA-Z0-9_-]+\.(tex|pdf|bib)$/.test(file))
      throw new Error("Invalid paper filename");
  const year = String(meta.date ?? "2026").slice(0, 4);
  const bibtexKey = meta.bibtexKey ?? `kayadan${year}${slug.replace(/[^a-z0-9]/gi, "")}`;
  const authorsList = Array.isArray(meta.authors) ? meta.authors : ["Muja Kayadan"];
  const bibAuthors = authorsList
    .map((name) => {
      const parts = name.trim().split(/\s+/);
      if (parts.length < 2) return name;
      const last = parts.at(-1);
      const rest = parts.slice(0, -1).join(" ");
      return `${last}, ${rest}`;
    })
    .join(" and ");

  const texPath = path.join(paperDir, meta.texFile ?? "main.tex");
  // The optimization manuscripts cite other papers with DOIs in the body.
  const explicitDoi = typeof meta.doi === "string" && meta.doi ? meta.doi : undefined;
  const doi = explicitDoi ?? (geometryPaper ? undefined : extractDoiFromTex(texPath));

  const converted = convertLatexDocument({
    texPath,
    baseDir: paperDir,
    bibPath: path.join(paperDir, meta.bibFile ?? "refs.bib"),
    slug,
    figureSourceDir: path.join(paperDir, "figures"),
    figurePublicDir: path.join(PUBLIC_PAPERS_DIR, slug),
    pdfMap: { source: meta.pdfFile ?? "main.pdf", dest: meta.pdfFile ?? "main.pdf" },
    paperMetadata: {
      fallbackTitle: meta.title ?? slug,
      geometryManuscript: geometryPaper && meta.texFile === "manuscript.tex",
      figureAlt: meta.figureAlt,
    },
  });

  const updatedAt =
    typeof meta.updatedAt === "string" && meta.updatedAt
      ? meta.updatedAt
      : getGitUpdatedAt(paperDir);

  return {
    slug,
    kind: meta.kind ?? "paper",
    date: String(meta.date ?? "2026"),
    ...(updatedAt ? { updatedAt } : {}),
    ...(meta.revision ? { revision: meta.revision } : {}),
    authors: authorsList,
    tags: Array.isArray(meta.tags) ? meta.tags : [],
    ...(meta.repoUrl ? { repoUrl: meta.repoUrl } : {}),
    ...(doi ? { doi } : {}),
    bibtex: `@article{${bibtexKey},
  author = {${bibAuthors}},
  title = {${converted.title}},
  year = {${year}},${formatBibtexDoiLine(doi)}
  url = {https://mujakayadan.com/papers/${slug}}
}`,
    citations: converted.citations,
    defaultLang: "en",
    variants: {
      en: {
        lang: "en",
        label: "English",
        title: converted.title,
        abstract: converted.abstract,
        markdown: converted.markdown,
        headings: converted.headings,
        readingTimeMinutes: converted.readingTimeMinutes,
        ...(converted.pdfUrl ? { pdfUrl: converted.pdfUrl } : {}),
      },
    },
  };
}

function main() {
  ensureDir(PUBLIC_PAPERS_DIR);
  ensureDir(path.dirname(OUTPUT_FILE));

  const monarchyEn = convertLatexDocument({
    texPath: path.join(MONARCHY_PAPER_DIR, "paper.tex"),
    baseDir: MONARCHY_PAPER_DIR,
    bibPath: path.join(MONARCHY_PAPER_DIR, "refs.bib"),
    slug: "crowns-and-ballots",
    figureSourceDir: path.resolve(MONARCHY_PAPER_DIR, "..", "figures"),
    figurePublicDir: path.join(PUBLIC_PAPERS_DIR, "crowns-and-ballots"),
    pdfMap: { source: "paper.pdf", dest: "paper.pdf" },
    paperMetadata: { fallbackTitle: "Crowns and Ballots" },
  });

  const monarchyTr = convertLatexDocument({
    texPath: path.join(MONARCHY_PAPER_DIR, "paper_tr.tex"),
    baseDir: MONARCHY_PAPER_DIR,
    bibPath: path.join(MONARCHY_PAPER_DIR, "refs.bib"),
    slug: "crowns-and-ballots",
    figureSourceDir: path.resolve(MONARCHY_PAPER_DIR, "..", "figures"),
    figurePublicDir: path.join(PUBLIC_PAPERS_DIR, "crowns-and-ballots"),
    pdfMap: { source: "paper_tr.pdf", dest: "paper_tr.pdf" },
    paperMetadata: { fallbackTitle: "Taçlar ve Oylar" },
  });

  const genoformerEn = convertLatexDocument({
    texPath: path.join(GENOFORMER_PAPER_DIR, "main.tex"),
    baseDir: GENOFORMER_PAPER_DIR,
    bibPath: path.join(GENOFORMER_PAPER_DIR, "refs.bib"),
    slug: "genoformer",
    figureSourceDir: path.join(GENOFORMER_PAPER_DIR, "figures"),
    figurePublicDir: path.join(PUBLIC_PAPERS_DIR, "genoformer"),
    pdfMap: { source: "main.pdf", dest: "main.pdf" },
    paperMetadata: { fallbackTitle: "Genoformer" },
  });

  const wildlifeEn = convertLatexDocument({
    texPath: path.join(WILDLIFE_PAPER_DIR, "main.tex"),
    baseDir: WILDLIFE_PAPER_DIR,
    bibPath: path.join(WILDLIFE_PAPER_DIR, "references.bib"),
    slug: "fairfield-wildlife",
    figureSourceDir: path.join(WILDLIFE_PAPER_DIR, "figures"),
    figurePublicDir: path.join(PUBLIC_PAPERS_DIR, "fairfield-wildlife"),
    pdfMap: { source: "main.pdf", dest: "main.pdf" },
    paperMetadata: { fallbackTitle: "Fairfield Wildlife Surveillance" },
  });

  const rfEn = convertLatexDocument({
    texPath: path.join(RF_PAPER_DIR, "main.tex"),
    baseDir: RF_PAPER_DIR,
    bibPath: path.join(RF_PAPER_DIR, "refs.bib"),
    slug: "rf-energy-harvesting",
    figureSourceDir: path.join(RF_PAPER_DIR, "figures"),
    figurePublicDir: path.join(PUBLIC_PAPERS_DIR, "rf-energy-harvesting"),
    pdfMap: { source: "main.pdf", dest: "main.pdf" },
    paperMetadata: {
      fallbackTitle: "Design and Simulation of an Ambient RF Energy Harvesting Rectenna System",
    },
  });

  const monorepoPapers = importMonorepoPapers(PAPERS_DIR);

  const eggSexingPaper1En = convertLatexDocument({
    texPath: path.join(EGG_SEXING_PAPER1_DIR, "main.tex"),
    baseDir: EGG_SEXING_PAPER1_DIR,
    bibPath: path.join(EGG_SEXING_PAPER1_DIR, "refs.bib"),
    slug: "egg-sexing-shape-index",
    figureSourceDir: path.join(EGG_SEXING_PAPER1_DIR, "figures"),
    figurePublicDir: path.join(PUBLIC_PAPERS_DIR, "egg-sexing-shape-index"),
    pdfMap: { source: "main.pdf", dest: "main.pdf" },
    paperMetadata: {
      fallbackTitle: "High Accuracy Gender Determination Using the Egg Shape Index",
    },
  });

  const eggSexingPaper2En = convertLatexDocument({
    texPath: path.join(EGG_SEXING_PAPER2_DIR, "main.tex"),
    baseDir: EGG_SEXING_PAPER2_DIR,
    bibPath: path.join(EGG_SEXING_PAPER2_DIR, "refs.bib"),
    slug: "egg-sexing-cnn-sorter",
    figureSourceDir: path.join(EGG_SEXING_PAPER2_DIR, "figures"),
    figurePublicDir: path.join(PUBLIC_PAPERS_DIR, "egg-sexing-cnn-sorter"),
    pdfMap: { source: "main.pdf", dest: "main.pdf" },
    paperMetadata: {
      fallbackTitle:
        "Comparative Pre-Incubation Chick Sex Classification Using Egg Morphology, Transfer Learning, and Automated Mechanical Sorting",
    },
  });

  const tokuEn = convertLatexDocument({
    texPath: path.join(TOKU_PAPER_DIR, "main.tex"),
    baseDir: TOKU_PAPER_DIR,
    bibPath: path.join(TOKU_PAPER_DIR, "refs.bib"),
    slug: "llm-token-economy",
    figureSourceDir: path.join(TOKU_PAPER_DIR, "figures"),
    figurePublicDir: path.join(PUBLIC_PAPERS_DIR, "llm-token-economy"),
    pdfMap: { source: "main.pdf", dest: "main.pdf" },
    paperMetadata: {
      fallbackTitle:
        "Token-Denominated Economies: Linking LLM Inference Tokens to a Unified Blockchain Currency for GPU Compute and Autonomous Robotics",
    },
  });

  const cinemaNarrativeEn = convertLatexDocument({
    texPath: path.join(CINEMA_NARRATIVE_PAPER_DIR, "main.tex"),
    baseDir: CINEMA_NARRATIVE_PAPER_DIR,
    bibPath: path.join(CINEMA_NARRATIVE_PAPER_DIR, "refs.bib"),
    slug: "cinema-narrative-gnn",
    figureSourceDir: path.join(CINEMA_NARRATIVE_PAPER_DIR, "figures"),
    figurePublicDir: path.join(PUBLIC_PAPERS_DIR, "cinema-narrative-gnn"),
    pdfMap: { source: "main.pdf", dest: "main.pdf" },
    paperMetadata: {
      fallbackTitle:
        "NarrativeGraph: Temporal Attributed Character-Relationship Graph Neural Networks for Cinema Modeling and Long-Form Video Conditioning",
    },
  });

  const skillLoraBenchEn = convertLatexDocument({
    texPath: path.join(SKILL_LORA_BENCH_PAPER_DIR, "main.tex"),
    baseDir: SKILL_LORA_BENCH_PAPER_DIR,
    bibPath: path.join(SKILL_LORA_BENCH_PAPER_DIR, "refs.bib"),
    slug: "skill-lora-bench",
    figureSourceDir: path.join(SKILL_LORA_BENCH_PAPER_DIR, "figures"),
    figurePublicDir: path.join(PUBLIC_PAPERS_DIR, "skill-lora-bench"),
    pdfMap: { source: "main.pdf", dest: "main.pdf" },
    paperMetadata: {
      fallbackTitle:
        "How Much Harness Does a Tool-Using Model Need? Benchmarking Skills-in-Weights and Policy-Gated Tool Routing",
    },
  });

  const monarchyDoi = extractDoiFromTex(path.join(MONARCHY_PAPER_DIR, "paper.tex"));
  const genoformerDoi = extractDoiFromTex(path.join(GENOFORMER_PAPER_DIR, "main.tex"));
  const wildlifeDoi = extractDoiFromTex(path.join(WILDLIFE_PAPER_DIR, "main.tex"));
  const rfDoi = extractDoiFromTex(path.join(RF_PAPER_DIR, "main.tex"));
  const eggSexingPaper1Doi = "10.1038/s41598-023-27772-4";
  const eggSexingPaper2Doi = extractDoiFromTex(path.join(EGG_SEXING_PAPER2_DIR, "main.tex"));
  const tokuDoi = extractDoiFromTex(path.join(TOKU_PAPER_DIR, "main.tex"));
  const cinemaNarrativeDoi = extractDoiFromTex(path.join(CINEMA_NARRATIVE_PAPER_DIR, "main.tex"));
  const skillLoraBenchDoi =
    extractDoiFromTex(path.join(SKILL_LORA_BENCH_PAPER_DIR, "main.tex")) ??
    "10.5281/zenodo.25219988";

  const importedPapers = [
    {
      slug: "crowns-and-ballots",
      kind: "paper",
      date: "2026",
      ...(getGitUpdatedAt(MONARCHY_PAPER_DIR)
        ? { updatedAt: getGitUpdatedAt(MONARCHY_PAPER_DIR) }
        : {}),
      authors: ["Muja Kayadan"],
      tags: ["Political Science", "Comparative Politics", "Statistics", "Random Forest"],
      repoUrl: "https://github.com/mujakayadan/monarchy-vs-democracy",
      ...(monarchyDoi ? { doi: monarchyDoi } : {}),
      bibtex: `@article{kayadan2026crowns,
  author = {Kayadan, Muja},
  title = {${monarchyEn.title}},
  year = {2026},${formatBibtexDoiLine(monarchyDoi)}
  url = {https://mujakayadan.com/papers/crowns-and-ballots}
}`,
      citations: monarchyEn.citations,
      defaultLang: "en",
      variants: {
        en: {
          lang: "en",
          label: "English",
          title: monarchyEn.title,
          abstract: monarchyEn.abstract,
          markdown: monarchyEn.markdown,
          headings: monarchyEn.headings,
          readingTimeMinutes: monarchyEn.readingTimeMinutes,
          ...(monarchyEn.pdfUrl ? { pdfUrl: monarchyEn.pdfUrl } : {}),
        },
        tr: {
          lang: "tr",
          label: "Türkçe",
          title: monarchyTr.title,
          abstract: monarchyTr.abstract,
          markdown: monarchyTr.markdown,
          headings: monarchyTr.headings,
          readingTimeMinutes: monarchyTr.readingTimeMinutes,
          ...(monarchyTr.pdfUrl ? { pdfUrl: monarchyTr.pdfUrl } : {}),
        },
      },
    },
    {
      slug: "genoformer",
      kind: "paper",
      date: "2026-12",
      ...(getGitUpdatedAt(GENOFORMER_PAPER_DIR)
        ? { updatedAt: getGitUpdatedAt(GENOFORMER_PAPER_DIR) }
        : {}),
      revision: "v0.2.0-draft",
      authors: ["Muja Kayadan"],
      tags: ["Genomics", "Foundation Models", "Transformers", "Bioinformatics"],
      repoUrl: "https://github.com/mujakayadan/genoformer",
      ...(genoformerDoi ? { doi: genoformerDoi } : {}),
      bibtex: `@article{kayadan2026genoformer,
  author = {Kayadan, Muja},
  title = {${genoformerEn.title}},
  year = {2026},
  note = {Revision v0.2.0-draft},${formatBibtexDoiLine(genoformerDoi)}
  url = {https://mujakayadan.com/papers/genoformer}
}`,
      citations: genoformerEn.citations,
      defaultLang: "en",
      variants: {
        en: {
          lang: "en",
          label: "English",
          title: genoformerEn.title,
          abstract: genoformerEn.abstract,
          markdown: genoformerEn.markdown,
          headings: genoformerEn.headings,
          readingTimeMinutes: genoformerEn.readingTimeMinutes,
          ...(genoformerEn.pdfUrl ? { pdfUrl: genoformerEn.pdfUrl } : {}),
        },
      },
    },
    {
      slug: "fairfield-wildlife",
      kind: "paper",
      date: "2026-12",
      ...(getGitUpdatedAt(WILDLIFE_PAPER_DIR)
        ? { updatedAt: getGitUpdatedAt(WILDLIFE_PAPER_DIR) }
        : {}),
      authors: ["Muja Kayadan", "Sahana Cidambi", "Rana Badawy"],
      tags: ["Computer Vision", "Wildlife Surveillance", "YOLOv8", "ONNX Runtime", "Edge AI"],
      repoUrl: "https://github.com/mujakayadan/fairfield-wildlife",
      ...(wildlifeDoi ? { doi: wildlifeDoi } : {}),
      bibtex: `@article{kayadan2026fairfield,
  author = {Kayadan, Muja and Cidambi, Sahana and Badawy, Rana},
  title = {${wildlifeEn.title}},
  year = {2026},${formatBibtexDoiLine(wildlifeDoi)}
  url = {https://mujakayadan.com/papers/fairfield-wildlife}
}`,
      citations: wildlifeEn.citations,
      defaultLang: "en",
      variants: {
        en: {
          lang: "en",
          label: "English",
          title: wildlifeEn.title,
          abstract: wildlifeEn.abstract,
          markdown: wildlifeEn.markdown,
          headings: wildlifeEn.headings,
          readingTimeMinutes: wildlifeEn.readingTimeMinutes,
          ...(wildlifeEn.pdfUrl ? { pdfUrl: wildlifeEn.pdfUrl } : {}),
        },
      },
    },
    {
      slug: "rf-energy-harvesting",
      kind: "paper",
      date: "2026-12",
      ...(getGitUpdatedAt(RF_PAPER_DIR) ? { updatedAt: getGitUpdatedAt(RF_PAPER_DIR) } : {}),
      authors: ["Muja Kayadan"],
      tags: ["RF Energy Harvesting", "Rectenna", "CST Studio", "Schottky Rectifier", "LTC3108-1"],
      repoUrl: "https://github.com/mujakayadan/rf-energy-harvesting",
      ...(rfDoi ? { doi: rfDoi } : {}),
      bibtex: `@article{kayadan2026rf,
  author = {Kayadan, Muja},
  title = {${rfEn.title}},
  year = {2026},${formatBibtexDoiLine(rfDoi)}
  url = {https://mujakayadan.com/papers/rf-energy-harvesting}
}`,
      citations: rfEn.citations,
      defaultLang: "en",
      variants: {
        en: {
          lang: "en",
          label: "English",
          title: rfEn.title,
          abstract: rfEn.abstract,
          markdown: rfEn.markdown,
          headings: rfEn.headings,
          readingTimeMinutes: rfEn.readingTimeMinutes,
          ...(rfEn.pdfUrl ? { pdfUrl: rfEn.pdfUrl } : {}),
        },
      },
    },
    importMetadataPaper(CHESS_PAPER_DIR, "llm-chess-knockout"),
    importMetadataPaper(PLENUM_PAPER_DIR, "plenum-evidence-exchange"),
    importMetadataPaper(IDIOLECT_PAPER_DIR, "factorized-idiolects"),
    ...importMonorepoPapers(OPTIMIZATION_PAPER_DIR, { geometryPaper: true }),
    ...monorepoPapers,
    {
      slug: "egg-sexing-shape-index",
      kind: "paper",
      date: "2023",
      ...(getGitUpdatedAt(EGG_SEXING_PAPER1_DIR)
        ? { updatedAt: getGitUpdatedAt(EGG_SEXING_PAPER1_DIR) }
        : {}),
      authors: ["Muja Kayadan", "Yunus Uzun"],
      tags: [
        "Agricultural AI",
        "Egg Shape Index",
        "RUSBoosted Trees",
        "Image Processing",
        "Precision Poultry",
      ],
      repoUrl: "https://github.com/mujakayadan/egg-sexing",
      doi: eggSexingPaper1Doi,
      bibtex: `@article{kayadan2023eggsexing,
  author = {Kayadan, Muja and Uzun, Yunus},
  title = {${eggSexingPaper1En.title}},
  journal = {Scientific Reports},
  year = {2023},
  volume = {13},
  pages = {504},${formatBibtexDoiLine(eggSexingPaper1Doi)}
  url = {https://mujakayadan.com/papers/egg-sexing-shape-index}
}`,
      citations: eggSexingPaper1En.citations,
      defaultLang: "en",
      variants: {
        en: {
          lang: "en",
          label: "English",
          title: eggSexingPaper1En.title,
          abstract: eggSexingPaper1En.abstract,
          markdown: eggSexingPaper1En.markdown,
          headings: eggSexingPaper1En.headings,
          readingTimeMinutes: eggSexingPaper1En.readingTimeMinutes,
          ...(eggSexingPaper1En.pdfUrl ? { pdfUrl: eggSexingPaper1En.pdfUrl } : {}),
        },
      },
    },
    {
      slug: "egg-sexing-cnn-sorter",
      kind: "paper",
      date: "2023",
      ...(getGitUpdatedAt(EGG_SEXING_PAPER2_DIR)
        ? { updatedAt: getGitUpdatedAt(EGG_SEXING_PAPER2_DIR) }
        : {}),
      authors: ["Muja Kayadan"],
      tags: [
        "Computer Vision",
        "Transfer Learning",
        "Inception-v3",
        "Embedded Systems",
        "Precision Poultry",
      ],
      repoUrl: "https://github.com/mujakayadan/egg-sexing",
      ...(eggSexingPaper2Doi ? { doi: eggSexingPaper2Doi } : {}),
      bibtex: `@article{kayadan2023eggsorter,
  author = {Kayadan, Muja},
  title = {${eggSexingPaper2En.title}},
  year = {2023},${formatBibtexDoiLine(eggSexingPaper2Doi)}
  url = {https://mujakayadan.com/papers/egg-sexing-cnn-sorter}
}`,
      citations: eggSexingPaper2En.citations,
      defaultLang: "en",
      variants: {
        en: {
          lang: "en",
          label: "English",
          title: eggSexingPaper2En.title,
          abstract: eggSexingPaper2En.abstract,
          markdown: eggSexingPaper2En.markdown,
          headings: eggSexingPaper2En.headings,
          readingTimeMinutes: eggSexingPaper2En.readingTimeMinutes,
          ...(eggSexingPaper2En.pdfUrl ? { pdfUrl: eggSexingPaper2En.pdfUrl } : {}),
        },
      },
    },
    {
      slug: "llm-token-economy",
      kind: "paper",
      date: "2026-12",
      ...(tokuDoi ? { doi: tokuDoi } : {}),
      authors: ["Muja Kayadan"],
      tags: [
        "Blockchain",
        "LLM Tokens",
        "Decentralized AI",
        "GPU Compute",
        "Robotics",
        "Tokenomics",
      ],
      repoUrl: "https://github.com/mujakayadan/llm-token-economy",
      bibtex: `@article{kayadan2026toku,
  author = {Kayadan, Muja},
  title = {${tokuEn.title}},
  year = {2026},${formatBibtexDoiLine(tokuDoi)}
  url = {https://mujakayadan.com/papers/llm-token-economy}
}`,
      citations: tokuEn.citations,
      defaultLang: "en",
      variants: {
        en: {
          lang: "en",
          label: "English",
          title: tokuEn.title,
          abstract: tokuEn.abstract,
          markdown: tokuEn.markdown,
          headings: tokuEn.headings,
          readingTimeMinutes: tokuEn.readingTimeMinutes,
          ...(tokuEn.pdfUrl ? { pdfUrl: tokuEn.pdfUrl } : {}),
        },
      },
    },
    {
      slug: "cinema-narrative-gnn",
      kind: "paper",
      date: "2026-12",
      ...(getGitUpdatedAt(CINEMA_NARRATIVE_PAPER_DIR)
        ? { updatedAt: getGitUpdatedAt(CINEMA_NARRATIVE_PAPER_DIR) }
        : {}),
      ...(cinemaNarrativeDoi ? { doi: cinemaNarrativeDoi } : {}),
      revision: "v0.1.0-draft",
      authors: ["Muja Kayadan"],
      tags: [
        "Graph Neural Networks",
        "Temporal Graphs",
        "Computational Narrative",
        "Video Conditioning",
      ],
      repoUrl: "https://github.com/mujakayadan/cinema-narrative-gnn",
      bibtex: `@article{kayadan2026narrativegraph,
  author = {Kayadan, Muja},
  title = {${cinemaNarrativeEn.title}},
  year = {2026},
  note = {Revision v0.1.0-draft},${formatBibtexDoiLine(cinemaNarrativeDoi)}
  url = {https://mujakayadan.com/papers/cinema-narrative-gnn}
}`,
      citations: cinemaNarrativeEn.citations,
      defaultLang: "en",
      variants: {
        en: {
          lang: "en",
          label: "English",
          title: cinemaNarrativeEn.title,
          abstract: cinemaNarrativeEn.abstract,
          markdown: cinemaNarrativeEn.markdown,
          headings: cinemaNarrativeEn.headings,
          readingTimeMinutes: cinemaNarrativeEn.readingTimeMinutes,
          ...(cinemaNarrativeEn.pdfUrl ? { pdfUrl: cinemaNarrativeEn.pdfUrl } : {}),
        },
      },
    },
    {
      slug: "skill-lora-bench",
      kind: "paper",
      date: "2026-12",
      ...(getGitUpdatedAt(SKILL_LORA_BENCH_PAPER_DIR)
        ? { updatedAt: getGitUpdatedAt(SKILL_LORA_BENCH_PAPER_DIR) }
        : {}),
      ...(skillLoraBenchDoi ? { doi: skillLoraBenchDoi } : {}),
      authors: ["Muja Kayadan"],
      tags: ["LLM Agents", "LoRA", "Tool Routing", "MCP", "Reinforcement Learning", "Benchmarks"],
      repoUrl: "https://github.com/mujakayadan/skill-lora-bench",
      bibtex: `@article{kayadan2026skilllorabench,
  author = {Kayadan, Muja},
  title = {${skillLoraBenchEn.title}},
  year = {2026},${formatBibtexDoiLine(skillLoraBenchDoi)}
  url = {https://mujakayadan.com/papers/skill-lora-bench}
}`,
      citations: skillLoraBenchEn.citations,
      defaultLang: "en",
      variants: {
        en: {
          lang: "en",
          label: "English",
          title: skillLoraBenchEn.title,
          abstract: skillLoraBenchEn.abstract,
          markdown: skillLoraBenchEn.markdown,
          headings: skillLoraBenchEn.headings,
          readingTimeMinutes: skillLoraBenchEn.readingTimeMinutes,
          ...(skillLoraBenchEn.pdfUrl ? { pdfUrl: skillLoraBenchEn.pdfUrl } : {}),
        },
      },
    },
  ];

  const tsContent = `import type { PublicationEntry } from "../types/content";

export const importedPapers: PublicationEntry[] = ${JSON.stringify(importedPapers, null, 2)};
`;

  fs.writeFileSync(OUTPUT_FILE, tsContent, "utf8");
  console.log(
    `Imported ${importedPapers.length} papers -> ${path.relative(repoRoot, OUTPUT_FILE)}`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
