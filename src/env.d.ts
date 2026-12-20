/// <reference types="astro/client" />
/// <reference types="vitest/globals" />
/// <reference types="@testing-library/jest-dom" />

interface ImportMetaEnv {
  readonly PUBLIC_YARBA_API_URL?: string;
  readonly PUBLIC_YARBA_PORTFOLIO_SUBDOMAIN?: string;
  readonly PUBLIC_YARBA_PORTFOLIO_TOKEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
