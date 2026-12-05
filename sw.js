const CACHE = "energy-bd-copilot-v5.0-final-offline";
const ASSETS = [
  "./", "./index.html", "./manifest.webmanifest", "./MODEL_VERSION.json",
  "./styles.css", "./components.css", "./mobile-fixes.css", "./v051.css", "./v052.css",
  "./catl-interview.css", "./assumption-engine.css", "./v3-finalization.css", "./v5-ui.css",
  "./model.js", "./pv-generation-v12.js", "./annual-series-v1.js", "./benchmarks.js",
  "./case-library-v1.js", "./confidence-engine.js", "./canonical-schema-v052.js",
  "./case-canonical-v052.js", "./case-compatibility-v052.js", "./national-resource-v5.js",
  "./smart-intake.js", "./bess-model-v11.js", "./regional-benchmark-v2.js",
  "./assumption-engine-v1.js", "./app.js", "./finance-v3.js",
  "./real-case-validation-v3.js", "./v3-finalization.js", "./v5-product-ux.js",
  "./v5-workspace-features.js", "./v5-optimization-v5.js",
  "./icons/favicon.svg", "./icons/app-icon.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => cached || fetch(event.request).catch(() => caches.match("./index.html")))
  );
});
