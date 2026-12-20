# MUJA//OS Roadmap

Tracked follow-ups outside the current static frontend checkout.

## 1. YARBA Portfolio Chat — Public GitHub Repo Context

Augment YARBA's public portfolio chat backend with live metadata from the portfolio owner's public GitHub repositories so answers stay grounded in current code and releases.

- **Owner resolution**: derive GitHub login strictly from `personal.github` in YARBA portfolio content (no hard-coded username).
- **Per-repo fields indexed**:
  - `name`
  - `description`
  - `topics`
  - `language`
  - `stargazers_count` (stars)
  - `pushed_at`
  - `README` excerpt (truncated to `<= 1500` characters)
- **Caching**: 6-hour server-side cache per resolved login.
- **Scope**: non-fork public repositories only; graceful empty fallback on GitHub API rate limit or timeout.

## 2. YARBA Live Voice Endpoint

Add server-side speech synthesis so the `ops-persona` call experience can optionally speak live chat responses without exposing any API keys to the browser.

- **Standalone TTS endpoint**: `POST /api/v1/public/portfolio/voice`
  - **Request body**: `{ "subdomain": string, "text": string }` with `text.length <= 600`.
  - **Response**: `audio/mpeg` binary stream.
  - **Voice configuration**: opt-in ElevenLabs `voice_id` stored strictly in YARBA server settings (never client-side API keys or browser-provided keys).
  - **Rate limit**: `10 req/min/IP`.
- **Conversation mode extension**: `POST /api/v1/public/portfolio/chat` optionally returns:

  ```json
  {
    "response": "...",
    "conversation_id": "...",
    "audio_url": "https://..."
  }
  ```
- **Client fallback policy**: when voice mode is disabled or unavailable, stay in text chat mode without fake browser TTS substitution.

## 3. First-Party CloudFront Telemetry Proxy (`/_t`)

Deploy the documented same-origin telemetry rewrite so ad blockers do not drop cross-origin `POST /api/v1/public/portfolio/events` beacons (`ERR_BLOCKED_BY_CLIENT`).

- Follow [`infra/cloudfront-telemetry-proxy.md`](../infra/cloudfront-telemetry-proxy.md):
  1. Add `api.yarba.app` HTTPS-only origin (`yarba-api-origin`) to CloudFront distribution `E1P8GRHWEERZVK`.
  2. Publish viewer-request CloudFront Function `rewrite-telemetry-path` (`cloudfront-js-2.0`).
  3. Add cache behavior for `/_t` ordered above `*` with `CachingDisabled` and `AllViewerExceptHostHeader`.
- Set `PUBLIC_TELEMETRY_PROXY_PATH=/_t` in the production GitHub Actions build environment.
- Verify with `curl -i -X POST https://mujakayadan.com/_t`.

## 4. `blog.mujakayadan.com` Permanent 301 Redirect

Redirect `blog.mujakayadan.com` traffic permanently to `https://mujakayadan.com`: `/` redirects to `https://mujakayadan.com/papers`, while other paths preserve `<path><query>` (including `/papers/*` and `/posts/*`).

- Follow [`infra/cloudfront-telemetry-proxy.md`](../infra/cloudfront-telemetry-proxy.md) (S3/CloudFront 301 redirect configuration):
  - Ensure `us-east-1` ACM certificate covers `blog.mujakayadan.com`.
  - Attach `blog.mujakayadan.com` CNAME + Route 53 Alias records.
  - Deploy `redirect-blog-subdomain` viewer-request function returning `301 Moved Permanently` to `https://mujakayadan.com/papers` for `/` and `https://mujakayadan.com<path><query>` for all other paths (preserving `/papers/*` and `/posts/*`).
- Verify `curl -I https://blog.mujakayadan.com/papers/<slug>` returns `301` pointing to `https://mujakayadan.com/papers/<slug>`.

## 5. Legacy Repository & Local Cleanup

Once the redirect and production checks are verified:

- [ ] Archive `mujakayadan/portfolio-legacy` on GitHub.
- [ ] Archive `mujakayadan/blog` on GitHub.
- [ ] Remove local checkout `<local-checkout>/muja-kayadan-portfolio`.

## 6. Swap `muja-call.mp4` for a HeyGen Talking-Head Render

The current `public/persona/muja-call.mp4` greeting clip is composed locally from ElevenLabs voice audio and a portrait image (HeyGen render pending credits, `RPT-0042`).

- [ ] Generate the HeyGen talking-head render once credits are available (`RPT-0042`).
- [ ] Replace `public/persona/muja-call.mp4` (and refresh `muja-call-poster.webp` / `muja-call.vtt` if timing changes).
- [ ] Keep H.264/AAC faststart encoding so circular call playback starts immediately across browsers.
