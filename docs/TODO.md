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

## 2. Production voice service

The call server runs on loopback for development. Public deployment needs a managed HTTPS route, abuse prevention for cloned speech, shared spending and transcription limits, and an approved retention policy for visitor recordings and transcripts. Set `PUBLIC_CALL_API_URL` for production builds only once the route is ready.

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
