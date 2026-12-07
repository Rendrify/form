import type { NextConfig } from "next";

// FORM is a local-first app with no server. A static export produces plain
// files that a service worker can precache in full for offline use.
// GitHub Pages serves the site from /<repo>/. The deploy workflow sets this;
// locally it is empty and the app runs at the root.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  devIndicators: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
