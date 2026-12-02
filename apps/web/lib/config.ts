/** Public URL of the NestJS API, used by the browser. */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');

/** Public URL of this site, used for absolute share links and link-preview images. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');

/** Where the Next.js server reaches the API (can be a private network URL). */
export const SERVER_API_URL = (process.env.API_URL || API_URL).replace(/\/$/, '');

export const YEAR = Number(process.env.NEXT_PUBLIC_WRAPPED_YEAR) || 2026;
