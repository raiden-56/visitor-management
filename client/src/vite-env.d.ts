/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_APP_VERSION?: string;
  /** Set to "false" to hide the Explore Demo entry point in a production deployment */
  readonly VITE_ENABLE_DEMO?: string;
  /** Set to "true" for static hosting with no API: hides account sign-in, visitors explore as guests. Ignored when VITE_API_URL is set. */
  readonly VITE_GUEST_ONLY?: string;
  /** Sub-path the app is served from, e.g. "/visitor-management/" on GitHub Pages. Defaults to "/". */
  readonly VITE_BASE_PATH?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
