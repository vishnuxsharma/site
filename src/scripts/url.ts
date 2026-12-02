// Prefix a site path with the deploy base (e.g. "/site" on GitHub Pages).
const BASE = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
export const url = (path: string) => `${BASE}/${path.replace(/^\//, '')}`;
