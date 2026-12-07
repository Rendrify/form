// Minimal static server for the production export in ./out.
// Usage: node scripts/serve.mjs [port]
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "out");
const port = Number(process.argv[2] || process.env.PORT || 3211);
// Mirror a basePath build, e.g. NEXT_PUBLIC_BASE_PATH=/form, as GitHub Pages does.
const base = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

if (!existsSync(out)) {
  console.error("No ./out folder. Run `npm run build` first.");
  process.exit(1);
}

createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (base) {
    if (path === base) {
      res.writeHead(301, { Location: `${base}/` }).end();
      return;
    }
    if (!path.startsWith(`${base}/`)) {
      res.writeHead(404).end("Not found");
      return;
    }
    path = path.slice(base.length);
  }
  let file = normalize(join(out, path));
  if (!file.startsWith(out)) {
    res.writeHead(403).end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) {
    const fallback = join(out, "404.html");
    res.writeHead(404, { "Content-Type": TYPES[".html"] }).end(existsSync(fallback) ? readFileSync(fallback) : "Not found");
    return;
  }
  res.writeHead(200, {
    "Content-Type": TYPES[extname(file)] ?? "application/octet-stream",
    // The service worker file itself must always be revalidated.
    "Cache-Control": file.endsWith("sw.js") ? "no-cache" : "public, max-age=0",
  });
  res.end(readFileSync(file));
}).listen(port, () => console.log(`FORM is running at http://localhost:${port}${base}/`));
