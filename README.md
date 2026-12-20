# mujakayadan.com

Unified Astro 7 static site for **Muja Kayadan**'s portfolio (`/`), research papers (`/papers`, `/papers/<slug>`), and engineering posts (`/posts/<slug>`).

## Stack

- **Framework:** Astro 7 (static SSG) + React 19 interactive islands + Tailwind CSS 4
- **LaTeX Ingestion:** `scripts/latex-ast.mjs` + `scripts/import-papers.mjs` (KaTeX math, two-pass labels/citations, DOI & git `updatedAt` extraction, Google Scholar `<meta name="citation_*">` tags)
- **Backend Integration:** YARBA public API (`/api/v1/public/portfolio/content`, `/chat`, `/events`, `/analytics/popular`)
- **Tooling:** pnpm, TypeScript, Biome 2, Vitest 5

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
