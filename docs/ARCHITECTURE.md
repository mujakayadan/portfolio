# MUJA//OS Architecture

Current-state architecture for `mujakayadan.com` — an Astro 7 static site with React 19 islands, backed by the YARBA API (`api.yarba.app`), GitHub public repositories, 12 upstream LaTeX research repositories, Zenodo DOI metadata, pre-rendered `ops-persona` call assets, and AWS S3 + CloudFront edge delivery.

Interactive visual explorer: **`/system`**

## 1. System Topology

```mermaid
flowchart LR
  subgraph Sources["01 // Upstream Sources"]
    PaperRepos["12 Upstream Paper Repos\n(LaTeX, BibTeX, Figures)"]
    Zenodo["Zenodo DOIs\n(Metadata & HTML Abstracts)"]
    GitHubAPI["GitHub Public Repos API\napi.github.com/users/<login>/repos"]
    YarbaAPI["YARBA API\napi.yarba.app"]
    Persona["Ops-Persona Assets\npublic/persona/studio.webp + timed audio"]
  end

  subgraph Ingestion["02 // CI & Ingestion"]
    Workflows["GitHub Actions\nnotify-paper-updated / validate-paper-reusable"]
    LatexAST["Zero-Dep LaTeX AST Parser\nscripts/latex-ast.mjs"]
    Importer["Paper Importer & Integrity Gate\nscripts/import-papers.mjs + KaTeX"]
  end

  subgraph Build["03 // Build & Origin"]
    Astro["Astro 7 SSG\nReact 19 + Tailwind 4"]
    S3["AWS S3 Bucket\nmujakayadan.com"]
  end

  subgraph Edge["04 // Edge & Runtime"]
    CF["CloudFront\nE1P8GRHWEERZVK\nmujakayadan-dir-index"]
    Browser["Visitor Browser\n/, /papers, /posts, /arcade, /system"]
  end

  PaperRepos -->|"dispatch / PR"| Workflows
  Workflows --> LatexAST
  LatexAST --> Importer
  Zenodo -->|"DOI metadata"| Importer
  Importer -->|"src/generated/papers.ts\npublic/papers/*"| Astro
  GitHubAPI -->|"non-fork public repos"| Astro
  YarbaAPI -->|"GET content (snake_case)"| Astro
  Persona -->|"static media"| Astro
  Astro -->|"aws s3 sync --delete"| S3
  S3 --> CF
  CF -->|"HTTPS/2"| Browser
  Browser -->|"chat / sendBeacon / refresh"| YarbaAPI
```

## 2. Paper Ingestion & CI Gate Flow

All 12 upstream research repositories (`papers`, `monarchy-vs-democracy`, `genoformer`, `fairfield-wildlife`, `rf-energy-harvesting`, `egg-sexing`, `llm-token-economy`, `cinema-narrative-gnn`, `skill-lora-bench`, `plenum`, `physics-informed-optimization-geometry`, `llm-chess-eval`) feed a single deterministic ingestion pipeline.

```mermaid
flowchart TD
  Pin["Portfolio PR pins optimization paper revision in CI and deployment"] --> Deploy
  PR["Upstream PR modifies paper files"] --> Validate["validate-paper-reusable.yml"]
  Validate --> Parse["scripts/latex-ast.mjs\n(expand macros, \\input, AST)"]
  Parse --> Checks{"Integrity & KaTeX Gate"}
  Checks -->|"Unconverted LaTeX / table spec / KaTeX error"| Fail["PR Check Fails"]
  Checks -->|"Pass"| Merge["Publish upstream paper"]
  Merge --> Dispatch["notify-paper-updated.yml\nrepository_dispatch: paper-updated"]
  Dispatch --> Deploy["deploy.yml\nCheckout portfolio + 12 paper repos (fetch-depth: 0)"]
  Deploy --> Import["scripts/import-papers.mjs\npoppler-utils PDF figures, DOI, git updatedAt"]
  Import --> Generated["src/generated/papers.ts + public/papers/*"]
  Generated --> Gate["pnpm run check\n(biome ci + tsc + vitest)"]
  Gate --> Build["pnpm run build (Astro 7 SSG)"]
  Build --> Publish["aws s3 sync dist/ --delete\nCloudFront /* invalidation"]
```

## 3. Live Hydration, Chat & Telemetry Flow

Static HTML serves immediately from CloudFront. Interactive islands hydrate asynchronously against `api.yarba.app`: `YarbaPortfolioContent` and chat payloads use `snake_case`, while `PopularArticleItem` (`pdfDownloads`, `doiClicks`, `repoClicks`) and telemetry `sessionId` use `camelCase` (telemetry routes via `PUBLIC_TELEMETRY_PROXY_PATH` when configured).

```mermaid
sequenceDiagram
  autonumber
  participant V as Visitor Browser
  participant CF as CloudFront (E1P8GRHWEERZVK)
  participant Y as YARBA API (api.yarba.app)
  participant P as public/persona/

  V->>CF: GET / (or /papers/<slug>, /arcade, /system)
  CF->>CF: Viewer-request fn: mujakayadan-dir-index
  CF-->>V: Pre-rendered HTML + hashed React 19 islands
  V->>Y: POST /api/v1/public/portfolio/events (sendBeacon, text/plain)
  Note over V,Y: Uses PUBLIC_TELEMETRY_PROXY_PATH (e.g. /_t) when configured
  V->>Y: GET /api/v1/public/portfolio/content (X-Portfolio-Site-Token)
  Y-->>V: Pure snake_case YarbaPortfolioContent
  opt /papers directory
    V->>Y: GET /api/v1/public/portfolio/analytics/popular?subdomain&site&days
    Y-->>V: PopularArticleItem[]
  end
  opt Interactive Call / Chat
    V->>P: Load studio.webp and timed audio
    V->>Y: POST /api/v1/public/portfolio/chat {subdomain, message, conversation_id, history}
    Y-->>V: {response, conversation_id}
  end
```

With the mic enabled, the browser processes 20 ms frames locally with libfvad. It requests echo cancellation and compares speech candidates against the decoded playback audio to reject delayed copies. Five voiced frames in the last eight during playback trigger interruption in as little as 100 ms. Opening the typing panel or submitting a new question cancels the pending reply. Confirmed speech pauses the player and aborts the previous browser request. Server work already started may still consume quota. Only detected turns are uploaded, with a short lead-in to preserve the opening consonant. The client waits for 380 ms of silence in live mode or 520 ms in clip mode. At 15 seconds the detector waits for silence before accepting another turn.

When PUBLIC_CALL_API_URL is set, API Gateway routes typed questions or mono 16 kHz PCM to the portfolio-voice Lambda in us-east-1. ElevenLabs transcribes speech. Direct matches skip inference. For other questions, the worker loads the public YARBA profile with /portfolio/call/yarba from Parameter Store and caches it for up to five minutes. It ranks public sections by question terms, carries a source ID for follow-ups and sends selected excerpts to Amazon Nova Micro for a written answer. Shared profileExtras.json supplies owner-confirmed and GitHub facts in both modes. Direct replies use recorded clips. Text chat remains separate.

DynamoDB atomically reserves quota before paid work. Limits are 6 turns per minute and 30 per UTC day per IP (IPv6 /64), 16 per client session per UTC day, 100 daily and 1,500 monthly across the site. Speech has separate caps of 480 seconds daily and 5,400 monthly, rounded up per turn. Failed calls consume reservations. Session IDs are replaceable and origin checks cannot authenticate callers. Gateway throttling supplements the global caps. Cloud infrastructure costs can still accrue after quotas are exhausted.

PUBLIC_CALL_LIVE_URL selects the Node Lambda response stream. Its function URL accepts POST from the same production origins. The wrapper invokes the quota-checked turn Lambda once with the request context. It emits a caption, then forwards raw provider audio as newline-delimited base64 MP3 chunks for eligible replies. Playback starts with MediaSource on supported browsers. Other browsers wait for a complete MP3. Interruption cancels browser consumption and pauses playback. Provider work may still be billed. Native echo cancellation handles streamed audio.

The server accepts synthesis decisions only from the turn Lambda. Fixed supplemental answers and short generated answers with a retrieval hit can qualify. Generated text must pass length, vocabulary, number and phrase screens against public excerpts. This heuristic cannot guarantee factual correctness. Visitor text and voice IDs cannot be submitted directly for synthesis. The wrapper reads the encrypted /portfolio/call/voice and /portfolio/call/scribe parameters, caches them for five minutes and uses the regional shared Lambda concurrency pool. Each streaming request also invokes the turn function, so simultaneous requests can exhaust capacity. Each eligible turn can synthesize up to 320 characters. The function URL bypasses Gateway throttling and shares the DynamoDB limits. Text generation and transcription complete before audio streaming starts.

For emergency shutdown disable the Live function URL and the POST /turn route, clear PUBLIC_CALL_LIVE_URL and PUBLIC_CALL_API_URL and rebuild the site. Restore the route with the stack configuration before re-enabling calls. Rotate the encrypted /portfolio/call/scribe parameter and recycle the Lambda runtime after a key change.

## 4. API Contracts & Surface Map

### YARBA API (`api.yarba.app`)

| Purpose                  | Method & Path                                    | Auth / Transport                                                   | Client Module                      |
| ------------------------ | ------------------------------------------------ | ------------------------------------------------------------------ | ---------------------------------- |
| Public portfolio content | `GET /api/v1/public/portfolio/content`           | `X-Portfolio-Site-Token`                                           | `src/services/yarbaApi.ts`         |
| Portfolio chat           | `POST /api/v1/public/portfolio/chat`             | JSON (`subdomain`, `message`, `conversation_id`, `history`)        | `src/services/portfolioChatApi.ts` |
| Activity telemetry       | `POST /api/v1/public/portfolio/events`           | `navigator.sendBeacon` (`text/plain`) + `fetch` keepalive fallback | `src/services/activityLogger.ts`   |
| Popular engagement       | `GET /api/v1/public/portfolio/analytics/popular` | Query (`subdomain`, `site`, `days`)                                | `src/services/yarbaApi.ts`         |

Schema drift verification runs via `scripts/generate-yarba-types.mjs` against `${PUBLIC_YARBA_API_URL}/openapi.json` (or `--spec <file>`).

### GitHub Public API

| Purpose             | Endpoint                                                                  | Notes                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Public repositories | `GET https://api.github.com/users/<login>/repos?per_page=100&sort=pushed` | Derived from YARBA `personal.github`; unauthenticated; 10s `AbortController` timeout; forks filtered out (`src/services/githubApi.ts`) |

### Application Routes & Surfaces

| Route                       | Theme                 | Purpose                                                                                                         |
| --------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------- |
| `/`                         | Obsidian (`MUJA//OS`) | YARBA project search, GitHub repositories, cinematic boot sequence, terminal dialog and research links          |
| `/papers`, `/papers/<slug>` | Editorial (`#FAF9F6`) | Research paper index, full-text LaTeX-derived manuscripts, KaTeX math, BibTeX, Google Scholar `citation_*` tags |
| `/posts/<slug>`             | Editorial (`#FAF9F6`) | Long-form engineering posts                                                                                     |
| `/arcade`                   | Obsidian (`MUJA//OS`) | Interactive CS Arcade & YARBA-driven trivia lab                                                                 |
| `/system`                   | Obsidian (`MUJA//OS`) | Interactive architecture pipeline inspector and request tracer                                                  |

### AWS Edge Configuration

| Resource                      | Identifier / Setting                                                                            |
| ----------------------------- | ----------------------------------------------------------------------------------------------- |
| S3 Origin Bucket              | `mujakayadan.com` (`aws s3 sync portfolio/dist/ --delete`)                                      |
| CloudFront Distribution       | `E1P8GRHWEERZVK`                                                                                |
| Viewer-Request Function       | `mujakayadan-dir-index`                                                                         |
| Telemetry Proxy Config        | `infra/cloudfront-telemetry-proxy.md` (`/_t` -> `/api/v1/public/portfolio/events`)              |
| Subdomain 301 Redirect Config | `infra/cloudfront-telemetry-proxy.md` (`blog.mujakayadan.com` -> `301 https://mujakayadan.com`) |

## 5. Quality Gates

- **Formatting & Linting**: Biome 2 (`biome ci .`)
- **Type Checking**: TypeScript strict check (`tsc --noEmit`)
- **Tests**: Vitest 5 (`vitest run`) covering unit tests and `scripts/importedPapersIntegrity.test.mjs`
- **Combined Gate**: `pnpm run validate` (`check` + `astro build`)
