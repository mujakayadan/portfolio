export type SystemLayerId = "sources" | "ingestion" | "build" | "edge";

export type SystemNodeId =
  | "paper-repos"
  | "zenodo"
  | "github-api"
  | "yarba-api"
  | "ops-persona"
  | "gh-workflows"
  | "latex-ast"
  | "import-papers"
  | "astro-ssg"
  | "s3-origin"
  | "cloudfront"
  | "visitor-browser";

export type SystemNodeStatus = "live" | "ci-gate" | "asset" | "edge";

export interface SystemDetailEntry {
  label: string;
  value: string;
  tag?: "GET" | "POST" | "CI" | "CFG" | "FILE" | "PLANNED";
}

export interface SystemNode {
  id: SystemNodeId;
  label: string;
  shortLabel: string;
  sublabel: string;
  layer: SystemLayerId;
  status: SystemNodeStatus;
  statusLabel: string;
  accent: string;
  x: number;
  y: number;
  width: number;
  height: number;
  summary: string;
  details: SystemDetailEntry[];
  itemsTitle?: string;
  items?: string[];
  notes?: string;
}

export interface SystemEdge {
  id: string;
  from: SystemNodeId;
  to: SystemNodeId;
  label: string;
  accent: string;
  dashed?: boolean;
  path: string;
  labelX: number;
  labelY: number;
}

export interface TraceHop {
  id: string;
  edgeId: string;
  from: SystemNodeId;
  to: SystemNodeId;
  protocol: string;
  title: string;
  detail: string;
}

export interface SystemLayerMeta {
  id: SystemLayerId;
  index: string;
  label: string;
  x: number;
}

export const UPSTREAM_PAPER_REPOS: readonly string[] = [
  "papers",
  "monarchy-vs-democracy",
  "genoformer",
  "fairfield-wildlife",
  "rf-energy-harvesting",
  "egg-sexing",
  "llm-token-economy",
  "cinema-narrative-gnn",
  "skill-lora-bench",
  "LLM-Chess-Eval",
  "plenum",
  "physics-informed-optimization-geometry",
];

export const SYSTEM_LAYERS: readonly SystemLayerMeta[] = [
  { id: "sources", index: "01", label: "UPSTREAM SOURCES", x: 120 },
  { id: "ingestion", index: "02", label: "CI & INGESTION", x: 390 },
  { id: "build", index: "03", label: "BUILD & ORIGIN", x: 670 },
  { id: "edge", index: "04", label: "EDGE & CLIENT", x: 960 },
];

export const SYSTEM_NODES: readonly SystemNode[] = [
  {
    id: "paper-repos",
    label: `${UPSTREAM_PAPER_REPOS.length} Upstream Paper Repos`,
    shortLabel: `${UPSTREAM_PAPER_REPOS.length} Paper Repos`,
    sublabel: "LaTeX + BibTeX + Figures",
    layer: "sources",
    status: "live",
    statusLabel: "SOURCE",
    accent: "#00E5FF",
    x: 24,
    y: 52,
    width: 196,
    height: 76,
    summary:
      "Independent research repositories holding LaTeX manuscripts, BibTeX bibliographies, and source figures. The site checks every imported paper and builds the optimization series from a pinned revision.",
    details: [
      { label: "Dispatch trigger", value: "notify-paper-updated", tag: "CI" },
      { label: "PR validation", value: "validate-paper-reusable", tag: "CI" },
      { label: "Checkout depth", value: "fetch-depth: 0 (git updatedAt)", tag: "CFG" },
    ],
    itemsTitle: `Connected Upstream Repositories (${UPSTREAM_PAPER_REPOS.length})`,
    items: [...UPSTREAM_PAPER_REPOS],
  },
  {
    id: "zenodo",
    label: "Zenodo DOIs",
    shortLabel: "Zenodo DOIs",
    sublabel: "Metadata & HTML Abstracts",
    layer: "sources",
    status: "live",
    statusLabel: "INDEXED",
    accent: "#8B5CF6",
    x: 24,
    y: 152,
    width: 196,
    height: 72,
    summary:
      "DOI identifiers extracted directly from manuscript metadata or LaTeX source feed automated Zenodo metadata, BibTeX doi fields, rendered HTML abstracts, and Google Scholar citation meta tags.",
    details: [
      { label: "DOI extractor", value: "extractDoiFromTex()", tag: "FILE" },
      { label: "Scholar meta", value: "citation_doi / citation_pdf_url", tag: "CFG" },
      { label: "BibTeX export", value: "formatBibtexDoiLine()", tag: "FILE" },
    ],
  },
  {
    id: "github-api",
    label: "GitHub Public Repos API",
    shortLabel: "GitHub API",
    sublabel: "api.github.com/users/<login>",
    layer: "sources",
    status: "live",
    statusLabel: "LIVE API",
    accent: "#10B981",
    x: 24,
    y: 248,
    width: 196,
    height: 72,
    summary:
      "Unauthenticated public REST fetch scoped strictly to the login parsed from YARBA personal.github. Supplies live non-fork repositories, languages, stars, and push timestamps at build time.",
    details: [
      {
        label: "Repos endpoint",
        value: "GET https://api.github.com/users/<login>/repos?per_page=100&sort=pushed",
        tag: "GET",
      },
      { label: "Client module", value: "src/services/githubApi.ts", tag: "FILE" },
      { label: "Timeout policy", value: "10s AbortController, forks excluded", tag: "CFG" },
    ],
  },
  {
    id: "yarba-api",
    label: "YARBA API",
    shortLabel: "YARBA API",
    sublabel: "api.yarba.app",
    layer: "sources",
    status: "live",
    statusLabel: "LIVE API",
    accent: "#00E5FF",
    x: 24,
    y: 344,
    width: 196,
    height: 82,
    summary:
      "Backend control API powering pure snake_case portfolio content hydration, RAG-backed portfolio chat, popular engagement analytics, and non-blocking visitor telemetry events.",
    details: [
      { label: "Public content", value: "GET /api/v1/public/portfolio/content", tag: "GET" },
      { label: "Portfolio chat", value: "POST /api/v1/public/portfolio/chat", tag: "POST" },
      { label: "Activity events", value: "POST /api/v1/public/portfolio/events", tag: "POST" },
      {
        label: "Popular engagement",
        value: "GET /api/v1/public/portfolio/analytics/popular",
        tag: "GET",
      },
    ],
    notes:
      "Content requests authenticate with X-Portfolio-Site-Token. Activity telemetry dispatches via navigator.sendBeacon (text/plain) with fetch keepalive fallback.",
  },
  {
    id: "ops-persona",
    label: "Ops-Persona Call Asset",
    shortLabel: "Ops-Persona",
    sublabel: "ElevenLabs + Portrait",
    layer: "sources",
    status: "asset",
    statusLabel: "STATIC ASSET",
    accent: "#F59E0B",
    x: 24,
    y: 450,
    width: 196,
    height: 72,
    summary:
      "The browser combines studio footage with tracked mouth positions, timed voice clips and captions. Each project demo opens a narrated walkthrough.",
    details: [
      { label: "Studio footage", value: "public/persona/studio.mp4", tag: "FILE" },
      { label: "Speech poses", value: "public/persona/speech.webp", tag: "FILE" },
      { label: "Greeting timing", value: "public/persona/hello.json", tag: "FILE" },
    ],
    notes:
      "When configured, a separate call service sends microphone recordings to ElevenLabs for transcription and selects approved voice clips. Bedrock answers questions from public notes. Live mode can stream short answers in an AI voice with timed mouth movement. The browser can also use text chat.",
  },
  {
    id: "gh-workflows",
    label: "GitHub Workflows",
    shortLabel: "GH Workflows",
    sublabel: "Dispatch & PR Gate",
    layer: "ingestion",
    status: "ci-gate",
    statusLabel: "CI GATE",
    accent: "#00E5FF",
    x: 292,
    y: 92,
    width: 196,
    height: 82,
    summary:
      "Reusable GitHub Actions orchestrating upstream paper validation on every PR and repository_dispatch fan-in to rebuild and redeploy the portfolio whenever a manuscript updates.",
    details: [
      {
        label: "Reusable PR gate",
        value: ".github/workflows/validate-paper-reusable.yml",
        tag: "CI",
      },
      {
        label: "Dispatch caller",
        value: ".github/workflows/notify-paper-updated.yml",
        tag: "CI",
      },
      { label: "Deploy workflow", value: ".github/workflows/deploy.yml", tag: "CI" },
    ],
    notes:
      'Dispatch posts {"event_type":"paper-updated"} to GitHub dispatches API using BLOG_DISPATCH_TOKEN.',
  },
  {
    id: "latex-ast",
    label: "LaTeX AST Parser",
    shortLabel: "LaTeX AST",
    sublabel: "scripts/latex-ast.mjs",
    layer: "ingestion",
    status: "ci-gate",
    statusLabel: "ZERO-DEP",
    accent: "#8B5CF6",
    x: 292,
    y: 214,
    width: 196,
    height: 76,
    summary:
      "Zero-dependency Node parser that parses expanded LaTeX documents into a structured node AST for downstream conversion.",
    details: [
      { label: "Parser module", value: "scripts/latex-ast.mjs", tag: "FILE" },
      { label: "Runtime deps", value: "0 external dependencies (Node 24)", tag: "CFG" },
    ],
  },
  {
    id: "import-papers",
    label: "Paper Importer & CI Gate",
    shortLabel: "import-papers",
    sublabel: "KaTeX & Integrity Checks",
    layer: "ingestion",
    status: "ci-gate",
    statusLabel: "CI GATE",
    accent: "#10B981",
    x: 292,
    y: 332,
    width: 196,
    height: 82,
    summary:
      "Converts ASTs from the upstream repositories into Markdown with two-pass cross-references, tables, and BibTeX citations, extracts PDF figures via poppler-utils, emits src/generated/papers.ts and public/papers/, and enforces zero leaked LaTeX macros or tabular specs. Math blocks compile under KaTeX throwOnError in importedPapersIntegrity.test.mjs and validate-paper-reusable.yml.",
    details: [
      { label: "Importer script", value: "scripts/import-papers.mjs", tag: "FILE" },
      { label: "Figure tooling", value: "poppler-utils for PDF figure extraction", tag: "CFG" },
      { label: "Output bundle", value: "src/generated/papers.ts", tag: "FILE" },
      {
        label: "Integrity & KaTeX gate",
        value:
          "katex.renderToString(..., { throwOnError: true }) (importedPapersIntegrity.test.mjs & validate-paper-reusable.yml)",
        tag: "CI",
      },
    ],
  },
  {
    id: "astro-ssg",
    label: "Astro 7 SSG",
    shortLabel: "Astro 7 SSG",
    sublabel: "React 19 + Tailwind 4",
    layer: "build",
    status: "live",
    statusLabel: "BUILD",
    accent: "#00E5FF",
    x: 572,
    y: 198,
    width: 196,
    height: 92,
    summary:
      "Static site generator compiling /, /papers, /papers/<slug>, /posts/<slug>, /arcade, and /system into zero-JS-by-default HTML with hydrated React 19 interactive islands and typed YARBA data.",
    details: [
      { label: "Routes", value: "/, /papers, /posts, /arcade, /system", tag: "CFG" },
      {
        label: "Validation gate",
        value: "pnpm run validate (biome + tsc + vitest + build)",
        tag: "CI",
      },
      { label: "Schema check", value: "scripts/generate-yarba-types.mjs", tag: "FILE" },
      { label: "Output dir", value: "dist/ (HTML, CSS, hashed islands, KaTeX)", tag: "CFG" },
    ],
  },
  {
    id: "s3-origin",
    label: "AWS S3 Origin",
    shortLabel: "S3 Origin",
    sublabel: "mujakayadan.com",
    layer: "build",
    status: "edge",
    statusLabel: "ORIGIN",
    accent: "#F59E0B",
    x: 572,
    y: 344,
    width: 196,
    height: 76,
    summary:
      "Private static hosting bucket receiving atomic dist/ syncs from deploy.yml (aws s3 sync --delete), followed by full CloudFront cache invalidation on /*.",
    details: [
      { label: "Primary bucket", value: "s3://mujakayadan.com", tag: "CFG" },
      { label: "Sync step", value: "aws s3 sync portfolio/dist/ --delete", tag: "CI" },
      {
        label: "Invalidation",
        value: "aws cloudfront create-invalidation --paths '/*'",
        tag: "CI",
      },
    ],
  },
  {
    id: "cloudfront",
    label: "CloudFront Edge",
    shortLabel: "CloudFront",
    sublabel: "E1P8GRHWEERZVK",
    layer: "edge",
    status: "edge",
    statusLabel: "EDGE CDN",
    accent: "#8B5CF6",
    x: 862,
    y: 162,
    width: 196,
    height: 92,
    summary:
      "Global CDN distribution serving mujakayadan.com with directory-index rewriting. Documented extensions add a same-origin /_t telemetry proxy to api.yarba.app and a 301 redirect from blog.mujakayadan.com.",
    details: [
      { label: "Distribution ID", value: "E1P8GRHWEERZVK", tag: "CFG" },
      { label: "Viewer-request fn", value: "mujakayadan-dir-index", tag: "CFG" },
      {
        label: "Telemetry proxy",
        value: "/_t -> api.yarba.app/api/v1/public/portfolio/events",
        tag: "PLANNED",
      },
      {
        label: "301 redirect",
        value: "blog.mujakayadan.com -> 301 mujakayadan.com",
        tag: "PLANNED",
      },
    ],
    notes: "Full proxy & redirect function source lives in infra/cloudfront-telemetry-proxy.md.",
  },
  {
    id: "visitor-browser",
    label: "Visitor Browser",
    shortLabel: "Visitor Client",
    sublabel: "Islands + Telemetry + Chat",
    layer: "edge",
    status: "live",
    statusLabel: "RUNTIME",
    accent: "#10B981",
    x: 862,
    y: 318,
    width: 196,
    height: 92,
    summary:
      "Renders pre-built HTML immediately, then hydrates background YARBA refresh, SharedChat call interface (using public/persona/), interactive Arcade labs, and sendBeacon telemetry.",
    details: [
      {
        label: "Surface themes",
        value: "Obsidian (/, /arcade, /system) & Editorial (/papers)",
        tag: "CFG",
      },
      { label: "Live refresh", value: "GET /api/v1/public/portfolio/content", tag: "GET" },
      { label: "Chat turn", value: "POST /api/v1/public/portfolio/chat", tag: "POST" },
      { label: "Beacon events", value: "navigator.sendBeacon -> /events (or /_t)", tag: "POST" },
    ],
  },
];

export const SYSTEM_EDGES: readonly SystemEdge[] = [
  {
    id: "repos-to-workflows",
    from: "paper-repos",
    to: "gh-workflows",
    label: "dispatch / PR",
    accent: "#00E5FF",
    path: "M 220 90 L 256 90 Q 264 90 264 98 L 264 125 Q 264 133 272 133 L 292 133",
    labelX: 256,
    labelY: 79,
  },
  {
    id: "zenodo-to-import",
    from: "zenodo",
    to: "import-papers",
    label: "DOI metadata",
    accent: "#8B5CF6",
    path: "M 220 188 L 244 188 Q 252 188 252 196 L 252 346 Q 252 354 260 354 L 292 354",
    labelX: 256,
    labelY: 205,
  },
  {
    id: "workflows-to-ast",
    from: "gh-workflows",
    to: "latex-ast",
    label: "parse .tex",
    accent: "#00E5FF",
    path: "M 390 174 L 390 214",
    labelX: 428,
    labelY: 196,
  },
  {
    id: "ast-to-import",
    from: "latex-ast",
    to: "import-papers",
    label: "AST + BibTeX",
    accent: "#8B5CF6",
    path: "M 390 290 L 390 332",
    labelX: 432,
    labelY: 314,
  },
  {
    id: "import-to-ssg",
    from: "import-papers",
    to: "astro-ssg",
    label: "papers.ts",
    accent: "#10B981",
    path: "M 488 373 L 520 373 Q 528 373 528 365 L 528 262 Q 528 254 536 254 L 572 254",
    labelX: 528,
    labelY: 388,
  },
  {
    id: "github-to-ssg",
    from: "github-api",
    to: "astro-ssg",
    label: "public repos",
    accent: "#10B981",
    path: "M 220 284 L 266 284 Q 274 284 274 276 L 274 202 Q 274 194 282 194 L 516 194 Q 524 194 524 202 L 524 220 Q 524 228 532 228 L 572 228",
    labelX: 530,
    labelY: 186,
  },
  {
    id: "yarba-to-ssg",
    from: "yarba-api",
    to: "astro-ssg",
    label: "SSG content",
    accent: "#00E5FF",
    path: "M 220 385 L 266 385 Q 274 385 274 393 L 274 428 Q 274 436 282 436 L 538 436 Q 546 436 546 428 L 546 278 Q 546 270 554 270 L 572 270",
    labelX: 416,
    labelY: 451,
  },
  {
    id: "persona-to-ssg",
    from: "ops-persona",
    to: "astro-ssg",
    label: "public/persona",
    accent: "#F59E0B",
    dashed: true,
    path: "M 220 486 L 552 486 Q 560 486 560 478 L 560 282 Q 560 274 568 274 L 572 274",
    labelX: 390,
    labelY: 502,
  },
  {
    id: "ssg-to-s3",
    from: "astro-ssg",
    to: "s3-origin",
    label: "s3 sync",
    accent: "#F59E0B",
    path: "M 670 290 L 670 344",
    labelX: 702,
    labelY: 320,
  },
  {
    id: "s3-to-cloudfront",
    from: "s3-origin",
    to: "cloudfront",
    label: "origin fetch",
    accent: "#F59E0B",
    path: "M 768 382 L 804 382 Q 812 382 812 374 L 812 222 Q 812 214 820 214 L 862 214",
    labelX: 814,
    labelY: 202,
  },
  {
    id: "cloudfront-to-browser",
    from: "cloudfront",
    to: "visitor-browser",
    label: "HTTPS / dir-index",
    accent: "#8B5CF6",
    path: "M 960 254 L 960 318",
    labelX: 1020,
    labelY: 288,
  },
  {
    id: "browser-to-yarba",
    from: "visitor-browser",
    to: "yarba-api",
    label: "chat / sendBeacon",
    accent: "#10B981",
    dashed: true,
    path: "M 960 410 L 960 518 Q 960 526 952 526 L 122 526 Q 114 526 114 518 L 114 426",
    labelX: 660,
    labelY: 540,
  },
];

export const REQUEST_TRACE_HOPS: readonly TraceHop[] = [
  {
    id: "hop-1",
    edgeId: "repos-to-workflows",
    from: "paper-repos",
    to: "gh-workflows",
    protocol: "DISPATCH",
    title: "paper-repos -> gh-workflows",
    detail:
      "notify-paper-updated posts event_type=paper-updated when invoked by an upstream repo (typically on merge).",
  },
  {
    id: "hop-2",
    edgeId: "workflows-to-ast",
    from: "gh-workflows",
    to: "latex-ast",
    protocol: "NODE 24",
    title: "gh-workflows -> latex-ast",
    detail:
      "Zero-dep scripts/latex-ast.mjs expands \\input macros and parses LaTeX into structured AST.",
  },
  {
    id: "hop-3",
    edgeId: "ast-to-import",
    from: "latex-ast",
    to: "import-papers",
    protocol: "KATEX CI",
    title: "latex-ast -> import-papers",
    detail:
      "Emits src/generated/papers.ts, copies PDF figures via poppler-utils, validates math via KaTeX.",
  },
  {
    id: "hop-4",
    edgeId: "import-to-ssg",
    from: "import-papers",
    to: "astro-ssg",
    protocol: "ASTRO 7",
    title: "import-papers -> astro-ssg",
    detail:
      "Compiles /, /papers, /arcade, and /system alongside YARBA snake_case content & GitHub repos.",
  },
  {
    id: "hop-5",
    edgeId: "ssg-to-s3",
    from: "astro-ssg",
    to: "s3-origin",
    protocol: "AWS S3",
    title: "astro-ssg -> s3-origin",
    detail:
      "aws s3 sync portfolio/dist/ s3://mujakayadan.com --delete updates static artifacts atomically.",
  },
  {
    id: "hop-6",
    edgeId: "s3-to-cloudfront",
    from: "s3-origin",
    to: "cloudfront",
    protocol: "CDN EDGE",
    title: "s3-origin -> cloudfront",
    detail:
      "Distribution E1P8GRHWEERZVK invalidates /* and serves clean paths via mujakayadan-dir-index.",
  },
  {
    id: "hop-7",
    edgeId: "cloudfront-to-browser",
    from: "cloudfront",
    to: "visitor-browser",
    protocol: "HTTPS/2",
    title: "cloudfront -> visitor-browser",
    detail:
      "Browser receives static HTML immediately and hydrates interactive React 19 control-plane islands.",
  },
  {
    id: "hop-8",
    edgeId: "browser-to-yarba",
    from: "visitor-browser",
    to: "yarba-api",
    protocol: "POST / GET",
    title: "visitor-browser -> yarba-api",
    detail:
      "Live refresh, chat turns, and sendBeacon telemetry hit api.yarba.app (planned proxy: /_t).",
  },
];

export function getSystemNode(id: SystemNodeId): SystemNode {
  const found = SYSTEM_NODES.find((node) => node.id === id);
  if (!found) {
    throw new Error(`Unknown system node id: ${id}`);
  }
  return found;
}
