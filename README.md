# mujakayadan.com — MUJA//OS

**MUJA//OS** is a live control-plane portfolio, research publication archive, engineering blog, and interactive CS arcade for **Muja Kayadan** — built on Astro 7 SSG, React 19 islands, and Tailwind CSS 4.

## Surfaces

- **Portfolio (`/`)** highlights three YARBA projects, with a searchable index of the full collection, recent GitHub repositories, and links to research. Visitors can explore a rotating mathematical ribbon, open the keyboard terminal, or start a voice introduction and chat. Games run on `/arcade`.
- **System Topology (`/system`)**: Interactive architecture explainer mapping YARBA API endpoints, the 10 upstream paper repositories, Zenodo DOIs, GitHub public repos, zero-dep LaTeX AST ingestion, Astro 7 SSG, AWS S3 + CloudFront edge delivery, and end-to-end request tracing.
- **CS Arcade (`/arcade`)**: Interactive engineering lab featuring original browser experiments and live YARBA-driven trivia.
- **Research Papers & Blog (`/papers`, `/papers/<slug>`, `/posts/<slug>`)**: Warm editorial reading surface with full-text LaTeX-to-Markdown conversion (`scripts/latex-ast.mjs`, `scripts/import-papers.mjs`), KaTeX math rendering, BibTeX & DOI extraction, PDF figures (`poppler-utils`), and Google Scholar `citation_*` metadata.

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Current-state topology, Mermaid diagrams, API contracts, and edge config.
- [`docs/TODO.md`](docs/TODO.md) — Roadmap for GitHub-augmented YARBA chat, live voice endpoint, telemetry proxy, `blog.mujakayadan.com` 301 redirect, and repo archival.
- [`infra/cloudfront-telemetry-proxy.md`](infra/cloudfront-telemetry-proxy.md) — Exact AWS CloudFront `/_t` telemetry proxy and `blog.mujakayadan.com` `301` redirect runbook.

## Local Development

```bash
pnpm install
pnpm run import:papers
pnpm run dev
```

The Plenum study comes from `../plenum/paper` or `PLENUM_PAPER_DIR`. CI and deployment check out `mujakayadan/feat/experiment-papers` from `mujakayadan/plenum`. Publishing a paper update there dispatches `paper-updated` to this repository.

## Verification

```bash
pnpm run check     # Biome CI + TypeScript + Vitest
pnpm run validate  # check + Astro production build
```

## YARBA OpenAPI Schema Drift Check

`scripts/generate-yarba-types.mjs` verifies that `src/types/yarba.ts` stays aligned with YARBA's public portfolio schema (`YarbaPortfolioContent` and chat payloads use `snake_case`, while `PopularArticleItem` fields `pdfDownloads`, `doiClicks`, `repoClicks` and telemetry `sessionId` use `camelCase`, with telemetry routed via `PUBLIC_TELEMETRY_PROXY_PATH` when configured):

```bash
node scripts/generate-yarba-types.mjs
node scripts/generate-yarba-types.mjs --spec ./openapi.json
node scripts/generate-yarba-types.mjs --spec ./openapi.json --emit
```

## Reusable Upstream Paper Validation CI

Upstream paper repositories invoke `.github/workflows/validate-paper-reusable.yml` on pull requests and `.github/workflows/notify-paper-updated.yml` on merge:

```yaml
name: Validate Paper for Portfolio

on:
  pull_request:
    paths:
      - "paper/**"

jobs:
  validate:
    uses: mujakayadan/portfolio/.github/workflows/validate-paper-reusable.yml@main
    with:
      paper_dir: paper
      tex_file: main.tex
      bib_file: references.bib
      figure_dir: figures
```

## Telemetry Proxy Environment Variable

`src/services/activityLogger.ts` supports an optional `PUBLIC_TELEMETRY_PROXY_PATH` (for example `/_t`). When set, beacons `POST` to that same-origin path; when unset, they target `${PUBLIC_YARBA_API_URL}/api/v1/public/portfolio/events`.
