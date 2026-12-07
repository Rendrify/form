/** URL prefix when served from a subfolder, e.g. "/form" on GitHub Pages. Empty locally. */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Prefixes a root-relative asset path. next/link does this by itself; plain URLs need it. */
export const asset = (path: string) => `${BASE}${path}`;
