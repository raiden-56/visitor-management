/**
 * Build-time switches (see client/.env.example).
 *
 * GUEST_ONLY: the build is served from static hosting with no API behind it (the GitHub Pages
 * site). Account sign-in cannot work there, so it is hidden and visitors explore as guests.
 * Setting VITE_API_URL always wins: a build that knows its API keeps account sign-in.
 */
export const GUEST_ONLY = import.meta.env.VITE_GUEST_ONLY === 'true' && !import.meta.env.VITE_API_URL;

/** Guest/demo mode can be switched off for a production deployment with VITE_ENABLE_DEMO=false. */
export const DEMO_ENABLED = GUEST_ONLY || import.meta.env.VITE_ENABLE_DEMO !== 'false';
