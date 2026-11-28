#!/usr/bin/env node
// Renders a static HTML still to PNG.
//
//   node still.mjs <name> [--w 1080] [--h 1350]
//   Reads stills/<name>/index.html, writes out/<name>.png.

import { createReadStream, mkdirSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const name = process.argv[2];
if (!name) {
  console.error("usage: node still.mjs <name> [--w 1080] [--h 1350]");
  process.exit(1);
}
const arg = (k, d) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? Number(process.argv[i + 1]) : d;
};
const w = arg("w", 1080);
const h = arg("h", 1350);

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png" };
// Static server for promo/ on 127.0.0.1 (module scripts do not load from file://).
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  const file = resolve(ROOT, `.${path.endsWith("/") ? `${path}index.html` : path}`);
  if (!file.startsWith(ROOT)) return res.writeHead(403).end();
  try {
    if (!statSync(file).isFile()) throw new Error();
  } catch {
    return res.writeHead(404).end();
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.error("page error:", e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/stills/${name}/`);
await page.waitForFunction(() => window.__ready === true, null, { timeout: 30_000 });
mkdirSync(join(ROOT, "out"), { recursive: true });
const file = join(ROOT, "out", `${name}.png`);
await page.screenshot({ path: file, type: "png" });
await browser.close();
server.close();
console.log(file);
