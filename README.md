# mujakayadan.com — MUJA//OS

**MUJA//OS** is a live control-plane portfolio, research publication archive, engineering blog, and interactive CS arcade for **Muja Kayadan** — built on Astro 7 SSG, React 19 islands, and Tailwind CSS 4.

## Surfaces

- **Portfolio (`/`)** leads with engineering results, work history and the searchable YARBA collection, recent GitHub repositories, and links to research. The first visit plays a fictional recovery in a browser-local xterm.js emulator. The 10-second intro holds the greeting for two seconds, speeds through the recovery log, and ends with the portfolio reveal. Ctrl+C or Ctrl+X skips the intro. Take over opens the interactive shell, Esc closes it, and Ctrl+backtick reopens it. Type help, grep a skill, ask a question or open a section. Commands are restricted to the portfolio. No SSH or system shell is exposed. Reduced motion and direct section links bypass the replay. Games run on `/arcade`.
- **System Topology (`/system`)**: Interactive architecture explainer mapping YARBA API endpoints, the 12 upstream paper repositories, Zenodo DOIs, GitHub public repos, zero-dep LaTeX AST ingestion, Astro 7 SSG, AWS S3 + CloudFront edge delivery, and end-to-end request tracing.
- **CS Arcade (`/arcade`)**: Interactive engineering lab featuring original browser experiments and live YARBA-driven trivia.
- **Research Papers & Blog (`/papers`, `/papers/<slug>`, `/posts/<slug>`)**: Warm editorial reading surface with full-text LaTeX-to-Markdown conversion (`scripts/latex-ast.mjs`, `scripts/import-papers.mjs`), KaTeX math rendering, BibTeX & DOI extraction, PDF figures (`poppler-utils`), and Google Scholar `citation_*` metadata.

## Sharing and search

The build generates 1200 × 630 PNG previews under `/social/`, metadata for social networks and JSON-LD for the profile, projects and papers. Edit publication summaries in `src/lib/discovery.ts` and walkthrough links in `src/data/demos.ts`. Paper titles and abstracts supply defaults. The homepage offers demos with source links and lazy-loaded YouTube players. The crawler policy in `public/robots.txt` points to the sitemap index.

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Current-state topology, Mermaid diagrams, API contracts, and edge config.
- [`docs/TODO.md`](docs/TODO.md) — Roadmap for GitHub-augmented YARBA chat, voice evaluation, telemetry proxy, `blog.mujakayadan.com` 301 redirect, and repo archival.
- [`infra/cloudfront-telemetry-proxy.md`](infra/cloudfront-telemetry-proxy.md) — Exact AWS CloudFront `/_t` telemetry proxy and `blog.mujakayadan.com` `301` redirect runbook.

## Local Development

```bash
pnpm install
pnpm run import:papers
pnpm run dev
```

The [chess knockout study](https://mujakayadan.com/papers/llm-chess-knockout) uses `../LLM-Chess-Eval/studies/knockout/paper` or `CHESS_PAPER_DIR`. Pull requests check the paper from the chess repository’s `dev` branch. Builds on `main` and deployments use the published paper from the default branch. The chess workflow sends `paper-updated` when the validated paper reaches main.

The Plenum study comes from `../plenum/paper` or `PLENUM_PAPER_DIR`. CI and deployment check out `mujakayadan/feat/experiment-papers` from `mujakayadan/plenum`. Publishing a paper update there dispatches `paper-updated` to this repository.

The six optimization studies use `../physics-informed-optimization-geometry/paper`. Set `OPTIMIZATION_PAPER_DIR` to the root paper directory in a different checkout. Each study has its own `meta.json`, TeX source and PDF. For the typeset `manuscript.tex` papers, export inline TikZ diagrams in document order as `figures/tikz-1.pdf`, `figures/tikz-2.pdf` and so on, with matching `figureAlt` descriptions in metadata. Supply a DOI only in the study’s own metadata. CI and deployment import the same pinned research revision. Update both checkout refs together when publishing a new revision.

## Project demos and AI calls

Select a demo below a featured project to try an occupancy grid on a synthetic wall scan, rank real portfolio bullets by keyword overlap, or solve a pinned-rook chess puzzle. Each demo includes a narrated tour. The browser uses a silent studio video and a sheet of twelve mouth positions driven by predicted phonemes, word timing and measured audio energy. To regenerate tracks, install FFmpeg and run `uv run --with cmudict==1.1.3 python scripts/align-speech.py`. Local builds without either call URL support tours and YARBA text chat.

**Answer + mic** starts hands-free mode after browser permission. **Listen only**, project tours and calls opened from chat leave the mic off until enabled. Speak over the AI to interrupt. The browser detects speech locally and sends a clip after a pause or at 15 seconds. Turning the mic off, typing, minimizing, hiding the tab, switching to chat or hanging up releases the mic and discards any unfinished question. After a minute without speech, turn the mic back on to continue. The production API sends speech to ElevenLabs and can send questions to Amazon Bedrock. The service retains quota counters and sends eligible public answers to ElevenLabs for synthesis when live mode is enabled. Provider processing policies apply. Common answers play recorded clips. Portfolio Live streams short profile answers in the enrolled AI voice with synchronized mouth poses. Unsupported browsers buffer the audio. If synthesis is unavailable the caption and recorded introduction remain available.

Run `node --test infra/call/live.test.cjs` and `uv run --with boto3==1.45.5 python -B -m unittest discover -s infra/call` from the repository root. Deploy the API separately with `uv run --with boto3==1.45.5 python infra/call/deploy.py` using AWS credentials, YARBA_PORTFOLIO_TOKEN and, on initial setup, ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID for the enrolled voice. Set the GitHub Actions variable PUBLIC_CALL_API_URL to the URL output. To opt into streaming, set PUBLIC_CALL_LIVE_URL to LiveURL and rebuild. Clear the latter to use the clip service. Only the production origins are enabled. See [service limits](docs/ARCHITECTURE.md).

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

Participating paper repositories invoke `.github/workflows/validate-paper-reusable.yml` on pull requests and `.github/workflows/notify-paper-updated.yml` on merge:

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
