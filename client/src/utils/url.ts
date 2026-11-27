/**
 * Sub-path the app is served from, without a trailing slash:
 * '' at a domain root, '/visitor-management' on a GitHub Pages project site.
 * Comes from Vite's `base` (set with VITE_BASE_PATH at build time).
 */
export const BASE_PATH = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** Absolute URL of an in-app path, for QR codes and shared links. */
export const appUrl = (path: string) => `${window.location.origin}${BASE_PATH}${path}`;
