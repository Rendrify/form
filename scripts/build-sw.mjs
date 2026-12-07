// Runs after `vite build`. Writes dist/sw.js with a precache list of every
// built file, versioned by a hash of their contents. URLs are relative to the
// service worker, so the same build works at / and at /form/.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const hash = createHash("sha256");
const urls = ["./"];
for (const file of walk(dist).sort()) {
  const rel = relative(dist, file).split(sep).join("/");
  if (rel === "sw.js" || rel === ".nojekyll") continue;
  hash.update(rel).update(readFileSync(file));
  if (rel !== "index.html") urls.push(`./${rel}`);
}

const version = hash.digest("hex").slice(0, 12);
const template = readFileSync(join(root, "scripts", "sw.template.js"), "utf8");
writeFileSync(join(dist, "sw.js"), template.replace("__VERSION__", version).replace("__PRECACHE__", JSON.stringify(urls)));
writeFileSync(join(dist, ".nojekyll"), "");
console.log(`service worker: ${urls.length} files precached, version ${version}`);
