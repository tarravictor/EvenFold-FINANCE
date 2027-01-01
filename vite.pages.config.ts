import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
// Receipt scanning runs Tesseract.js on the device. Its worker, WebAssembly core
// (the three LSTM builds; the worker picks one per device) and English data are
// copied from node_modules into ocr/ so they load from this site, not a CDN.
function ocrAssets(): Plugin {
  const require = createRequire(import.meta.url);
  const dir = (pkg: string) => path.dirname(require.resolve(`${pkg}/package.json`));
  const files: [string, string][] = [
    ["ocr/worker.min.js", path.join(dir("tesseract.js"), "dist/worker.min.js")],
    ...["tesseract-core-lstm.wasm.js", "tesseract-core-simd-lstm.wasm.js", "tesseract-core-relaxedsimd-lstm.wasm.js"].map(name => [`ocr/core/${name}`, path.join(path.dirname(require.resolve("tesseract.js-core/package.json", { paths: [dir("tesseract.js")] })), name)] as [string, string]),
    ["ocr/lang/eng.traineddata.gz", path.join(dir("@tesseract.js-data/eng"), "4.0.0_best_int/eng.traineddata.gz")],
  ];
  return {
    name: "evenfold-ocr-assets",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const found = files.find(([name]) => req.url?.split("?")[0] === base + name);
        if (!found) return next();
        res.setHeader("Content-Type", found[0].endsWith(".js") ? "text/javascript" : "application/gzip");
        res.end(readFileSync(found[1]));
      });
    },
    generateBundle() { for (const [fileName, from] of files) this.emitFile({ type: "asset", fileName, source: readFileSync(from) }); },
  };
}
const base = process.env.GITHUB_REPOSITORY ? `/${process.env.GITHUB_REPOSITORY.split("/")[1]}/` : "/";
function offlineShell(): Plugin {
  return {
    name: "evenfold-offline-shell", apply: "build",
    generateBundle(_options, bundle) {
      const assets = [...new Set(["index.html", "manifest.webmanifest", "app-icon.svg", "add-icon.svg", ...Object.keys(bundle).filter(name => /\.(js|css|html|woff2)$/.test(name) && !name.startsWith("ocr/"))])];
      // Built files carry a fingerprint in their name. The ones from public/ do not, so their contents count too:
      // editing one gives the cache a new name, and every device drops the old copy.
      const fixed = ["manifest.webmanifest", "app-icon.svg", "add-icon.svg"].map(name => readFileSync(path.join(process.cwd(), "public", name), "utf8"));
      const revision = createHash("sha256").update(JSON.stringify([assets, fixed])).digest("hex").slice(0, 12);
      this.emitFile({ type: "asset", fileName: "sw.js", source: `
const CACHE = 'evenfold-shell-${revision}';
const BASE = ${JSON.stringify(base)};
const ASSETS = ${JSON.stringify(assets.map(name => base + name))};
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS))));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('evenfold-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !url.pathname.startsWith(BASE)) return;
  if (event.request.mode === 'navigate') event.respondWith(fetch(event.request).catch(() => caches.open(CACHE).then(cache => cache.match(BASE + 'index.html'))));
  else if (ASSETS.includes(url.pathname)) event.respondWith(caches.open(CACHE).then(cache => cache.match(event.request).then(found => found || fetch(event.request))));
});` });
    },
  };
}
export default defineConfig({ plugins: [react(), ocrAssets(), offlineShell()], resolve: { alias: { "@": path.resolve(process.cwd()) } }, base, build: { outDir: "pages-dist", emptyOutDir: true } });
