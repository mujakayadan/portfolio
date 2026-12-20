# AWS CloudFront Telemetry Proxy & Legacy Subdomain Redirect

Exact CloudFront configuration for:

1. First-party same-origin telemetry proxy (`/_t` -> `https://api.yarba.app/api/v1/public/portfolio/events`) to avoid ad-blocker `ERR_BLOCKED_BY_CLIENT` failures.
2. Permanent `301` redirect from legacy `blog.mujakayadan.com` to `mujakayadan.com`.

---

## 1. First-Party Telemetry Proxy (`/_t`)

### Step 1: Add YARBA API Origin (`mujakayadan.com` distribution)

| Setting           | Value                                                              |
| ----------------- | ------------------------------------------------------------------ |
| **Origin domain** | `api.yarba.app`                                                    |
| **Origin ID**     | `yarba-api-origin`                                                 |
| **Protocol**      | `HTTPS only` (`TLSv1.2`)                                           |
| **Origin path**   | _(leave blank — path is rewritten by the viewer-request function)_ |

### Step 2: Create Viewer-Request CloudFront Function (`rewrite-telemetry-path`)

Runtime: `cloudfront-js-2.0`

```js
function handler(event) {
  var request = event.request;
  if (request.uri === "/_t" || request.uri === "/_t/") {
    request.uri = "/api/v1/public/portfolio/events";
  }
  return request;
}
```

Publish the function to `LIVE`.

### Step 3: Add Cache Behavior (ordered above default `*`)

| Setting                                    | Value                                                                        |
| ------------------------------------------ | ---------------------------------------------------------------------------- |
| **Path pattern**                           | `/_t`                                                                        |
| **Origin**                                 | `yarba-api-origin`                                                           |
| **Viewer protocol policy**                 | `Redirect HTTP to HTTPS`                                                     |
| **Allowed HTTP methods**                   | `GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE`                               |
| **Cache policy**                           | Managed `CachingDisabled` (`4135ea2d-6df8-44a3-9df3-4b5a84be39ad`)           |
| **Origin request policy**                  | Managed `AllViewerExceptHostHeader` (`b689b0a8-53d0-40ab-baf2-68738e2966ac`) |
| **Function associations (Viewer request)** | `rewrite-telemetry-path`                                                     |

### Step 4: Enable in Build Environment

Set `PUBLIC_TELEMETRY_PROXY_PATH=/_t` in the production build environment (e.g. GitHub Actions secrets/vars). When set, `src/services/activityLogger.ts` posts beacons to `/_t` instead of cross-origin `${PUBLIC_YARBA_API_URL}/api/v1/public/portfolio/events`.

---

## 2. Legacy `blog.mujakayadan.com` -> `mujakayadan.com` 301 Redirect

### Option A: Shared Distribution (recommended)

1. Ensure the `us-east-1` ACM certificate attached to the `mujakayadan.com` CloudFront distribution includes SANs for `mujakayadan.com`, `www.mujakayadan.com`, and `blog.mujakayadan.com`.
2. Add `blog.mujakayadan.com` to **Alternate domain names (CNAMEs)** on the distribution.
3. Point Route 53 `A` / `AAAA` Alias records for `blog.mujakayadan.com` to the distribution.
4. Attach the viewer-request CloudFront Function below (`redirect-blog-subdomain`, runtime `cloudfront-js-2.0`) to the default (`*`) behavior:

```js
function serializeQuery(qs) {
  var parts = [];
  for (var key in qs) {
    if (!Object.prototype.hasOwnProperty.call(qs, key)) continue;
    var entry = qs[key];
    if (entry.multiValue) {
      for (var i = 0; i < entry.multiValue.length; i++) {
        parts.push(key + "=" + entry.multiValue[i].value);
      }
    } else if (entry.value !== "") {
      parts.push(key + "=" + entry.value);
    } else {
      parts.push(key);
    }
  }
  return parts.length > 0 ? "?" + parts.join("&") : "";
}

function handler(event) {
  var request = event.request;
  var host =
    request.headers.host && request.headers.host.value
      ? request.headers.host.value.toLowerCase()
      : "";

  if (host === "blog.mujakayadan.com") {
    var targetPath = request.uri === "/" ? "/papers" : request.uri;
    var query = serializeQuery(request.querystring || {});
    return {
      statusCode: 301,
      statusDescription: "Moved Permanently",
      headers: {
        location: { value: "https://mujakayadan.com" + targetPath + query },
        "cache-control": { value: "public, max-age=86400" },
      },
    };
  }

  return request;
}
```

_(If running a dedicated CloudFront distribution for `blog.mujakayadan.com`, attach the same function to its default `*` behavior.)_

---

## 3. Verification

```bash
# 1. Verify first-party telemetry proxy forwards POST /_t to YARBA
curl -i -X POST https://mujakayadan.com/_t \
  -H "Content-Type: text/plain" \
  -d '{"subdomain":"muja","site":"portfolio","event":"page_view","path":"/","sessionId":"smoke-check"}'

# 2. Verify legacy blog subdomain 301 redirects
curl -I https://blog.mujakayadan.com/
# Expected: HTTP/2 301, location: https://mujakayadan.com/papers

curl -I https://blog.mujakayadan.com/papers/genoformer
# Expected: HTTP/2 301, location: https://mujakayadan.com/papers/genoformer
```
