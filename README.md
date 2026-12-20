# mujakayadan.com

Unified sci-fi CS portfolio, research publication archive, engineering blog, and interactive arcade for **Muja Kayadan** — built on Astro 7 static SSG and React 19 islands.

## Architecture & Surfaces

- **Portfolio (`/`)**: Sci-fi CS terminal-inspired profile, career telemetry, projects, publications, live YARBA portfolio hydration, and interactive arcade mini-games.
- **Research Papers (`/papers`, `/papers/<slug>`)**: Full-text LaTeX-to-Markdown papers ingested from upstream repositories via `scripts/latex-ast.mjs` and `scripts/import-papers.mjs` (KaTeX math rendering, two-pass cross-references & BibTeX citations, DOI & git `updatedAt` extraction, PDF figures via `poppler-utils`, and Google Scholar `<meta name="citation_*">` tags).
- **Engineering Posts (`/posts/<slug>`)**: Long-form technical articles with syntax highlighting and math support.
- **YARBA Backend Integration**:
  - Public content hydration (`/api/v1/public/portfolio/content`)
  - Interactive portfolio chat (`/api/v1/public/portfolio/chat`)
  - Popular articles analytics (`/api/v1/public/portfolio/analytics/popular`)
  - Activity telemetry (`/api/v1/public/portfolio/events` or first-party proxy `/_t`)
- **Tooling**: Node 24, pnpm 11, Astro 7, React 19, Tailwind CSS 4, TypeScript, Biome 2, Vitest 5.

## Local Development

```bash
pnpm install
pnpm run import:papers
pnpm run dev
```

## Verification

```bash
pnpm run validate
```

## YARBA OpenAPI Schema Drift Check

`scripts/generate-yarba-types.mjs` is a zero-dependency Node script that fetches YARBA's OpenAPI specification (`${PUBLIC_YARBA_API_URL}/openapi.json` or a local `--spec <path>`) and verifies that `src/types/yarba.ts` stays in sync with the pure `snake_case` public portfolio schema.

```bash
# Verify against live YARBA OpenAPI spec (uses PUBLIC_YARBA_API_URL)
node scripts/generate-yarba-types.mjs

# Verify against a local OpenAPI JSON snapshot
node scripts/generate-yarba-types.mjs --spec ./openapi.json

# Emit generated TypeScript interfaces from the OpenAPI spec
node scripts/generate-yarba-types.mjs --spec ./openapi.json --emit
```

> **Optional `package.json` script (`check:yarba-schema`)**:
>
> ```json
> "check:yarba-schema": "node scripts/generate-yarba-types.mjs"
> ```

## Reusable Upstream Paper Validation CI

Upstream paper repositories can call `.github/workflows/validate-paper-reusable.yml` on pull requests to validate their LaTeX source against `mujakayadan/portfolio`'s `latex-ast.mjs` converter and KaTeX integrity rules **before** merging:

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

## First-Party Telemetry Proxy & Legacy Domain Redirect

To prevent ad blockers from blocking cross-origin telemetry requests (`ERR_BLOCKED_BY_CLIENT`), `src/services/activityLogger.ts` supports an optional `PUBLIC_TELEMETRY_PROXY_PATH` environment variable (for example, `PUBLIC_TELEMETRY_PROXY_PATH=/_t`).

- When `PUBLIC_TELEMETRY_PROXY_PATH` is set, activity events `POST` to that same-origin path (e.g. `/_t`).
- When unset, events fall back to direct `${PUBLIC_YARBA_API_URL}/api/v1/public/portfolio/events`.

See [`infra/cloudfront-telemetry-proxy.md`](infra/cloudfront-telemetry-proxy.md) for the exact AWS CloudFront origin, viewer-request rewrite function, cache behavior, and `blog.mujakayadan.com` -> `mujakayadan.com` `301` redirect configuration.
