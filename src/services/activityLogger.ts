import { getYarbaConfig } from "./yarbaApi";

export type ActivitySite = "portfolio" | "blog";

export type ActivityEventName =
  | "page_view"
  | "paper_view"
  | "pdf_download"
  | "doi_click"
  | "repo_click"
  | "project_click"
  | "blog_cta_click"
  | "chat_open"
  | "contact_submit";

export type ActivityMetadataValue = string | number | boolean;

export interface TrackActivityInput {
  site: ActivitySite;
  event: ActivityEventName;
  path?: string;
  target?: string;
  metadata?: Record<string, ActivityMetadataValue>;
}

const SESSION_STORAGE_KEY = "yarba_activity_session_id";
const MAX_PATH_LEN = 512;
const MAX_TARGET_LEN = 256;
const MAX_REFERRER_LEN = 512;
const MAX_METADATA_KEYS = 10;
const MAX_METADATA_STR_LEN = 200;

function getSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing) return existing.slice(0, 128);
    const id =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, id);
    return id.slice(0, 128);
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

function sanitizeMetadata(
  metadata?: Record<string, ActivityMetadataValue>,
): Record<string, ActivityMetadataValue> | undefined {
  if (!metadata) return undefined;
  const entries = Object.entries(metadata).slice(0, MAX_METADATA_KEYS);
  if (entries.length === 0) return undefined;
  const out: Record<string, ActivityMetadataValue> = {};
  for (const [key, value] of entries) {
    if (typeof value === "string") {
      out[key] = value.slice(0, MAX_METADATA_STR_LEN);
    } else if (typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

export function resolveTelemetryEndpoint(apiUrl?: string, proxyPath?: string): string | null {
  const trimmedProxy = proxyPath?.trim();
  if (trimmedProxy) {
    const withLeadingSlash = trimmedProxy.startsWith("/") ? trimmedProxy : `/${trimmedProxy}`;
    return withLeadingSlash.length > 1 ? withLeadingSlash.replace(/\/+$/, "") : withLeadingSlash;
  }
  const trimmedApiUrl = apiUrl?.trim().replace(/\/+$/, "");
  if (!trimmedApiUrl) return null;
  return `${trimmedApiUrl}/api/v1/public/portfolio/events`;
}

export function trackActivity({ site, event, path, target, metadata }: TrackActivityInput): void {
  const { apiUrl, subdomain } = getYarbaConfig();
  const endpoint = resolveTelemetryEndpoint(apiUrl, import.meta.env.PUBLIC_TELEMETRY_PROXY_PATH);
  if (!endpoint || !subdomain) return;

  const currentPath =
    (path ?? (typeof window !== "undefined" ? window.location.pathname : "/")) || "/";
  const referrer =
    typeof document !== "undefined" && document.referrer
      ? document.referrer.slice(0, MAX_REFERRER_LEN)
      : undefined;
  const sanitizedMeta = sanitizeMetadata(metadata);

  const payload = JSON.stringify({
    subdomain: subdomain.slice(0, 64),
    site,
    event,
    path: currentPath.slice(0, MAX_PATH_LEN),
    ...(target ? { target: target.slice(0, MAX_TARGET_LEN) } : {}),
    ...(referrer ? { referrer } : {}),
    sessionId: getSessionId(),
    ...(sanitizedMeta ? { metadata: sanitizedMeta } : {}),
  });

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const sent = navigator.sendBeacon(endpoint, new Blob([payload], { type: "text/plain" }));
      if (sent) return;
    }
    if (typeof fetch === "function") {
      void fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: payload,
        keepalive: true,
      }).catch(() => undefined);
    }
  } catch {
    // Non-blocking telemetry must never disrupt UI flows.
  }
}
