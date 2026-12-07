// Runs after `next build`. Walks the static export and writes out/sw.js with a
// precache list of every file, versioned by a hash of that list's contents.
import { createHash } from "node:crypto";
import { copyFileSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "out");
const base = (process.env.NEXT_PUBLIC_BASE_PATH || "").replace(/\/$/, "");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

// The client requests segment payloads as `__next.products.__PAGE__.txt`, but
// the export writes them to `__next.products/__PAGE__.txt`. Write a flat copy
// next to each so plain static hosting (and the precache) serve them.
function flatten(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (!statSync(full).isDirectory()) continue;
    if (name.startsWith("__next.")) {
      for (const file of walk(full)) {
        const flat = join(dir, `${name}.${relative(full, file).split(sep).join(".")}`);
        copyFileSync(file, flat);
      }
    } else flatten(full);
  }
}
flatten(out);

const hash = createHash("sha256");
const urls = [];
for (const file of walk(out).sort()) {
  const rel = relative(out, file).split(sep).join("/");
  if (rel === "sw.js" || rel === "404.html" || rel.startsWith("404/")) continue;
  // The nested originals are never requested; only their flat copies are.
  if (rel.split("/").slice(0, -1).some((dir) => dir.startsWith("__next."))) continue;
  hash.update(rel).update(readFileSync(file));
  // out/products/index.html is served at /products/
  urls.push(base + "/" + (rel === "index.html" ? "" : rel.endsWith("/index.html") ? rel.slice(0, -"index.html".length) : rel));
}

const version = hash.digest("hex").slice(0, 12);
const template = readFileSync(join(root, "scripts", "sw.template.js"), "utf8");
writeFileSync(join(out, "sw.js"), template.replace("__VERSION__", version).replace("__PRECACHE__", JSON.stringify(urls)));
// Pages serves files as-is; this stops it treating _next/ as a Jekyll folder.
writeFileSync(join(out, ".nojekyll"), "");
console.log(`service worker: ${urls.length} files precached, version ${version}`);
