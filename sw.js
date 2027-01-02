const CACHE_NAME = "lpu-cgpa-suite-v51";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./style.min.css?v=suite-51",
  "./core.js?v=suite-31",
  "./analyzer.js?v=suite-37",
  "./app.js?v=suite-50",
  "./analyzer-ui.js?v=suite-49",
  "./tour.js?v=suite-51",
  "./modules/dom.js",
  "./modules/storage.js",
  "./modules/charts.js",
  "./modules/pdf-export.js",
  "./modules/import-parser.js",
  "./vendor/jspdf.umd.min.js",
  "./vendor/jspdf.plugin.autotable.min.js",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
];

function isAppIndexPath(urlStr) {
  try {
    const u = new URL(urlStr);
    return u.pathname === "/" || u.pathname === "/index.html";
  } catch {
    return false;
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  // Cache Public Sans Google Fonts stylesheets and woff2 files for offline use
  if (
    req.url.startsWith("https://fonts.googleapis.com/") ||
    req.url.startsWith("https://fonts.gstatic.com/")
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && (res.ok || res.type === "opaque")) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        });
      })
    );
    return;
  }

  if (!req.url.startsWith(self.location.origin)) return;

  // Network-first for HTML navigation; cache ONLY valid 200 OK HTML responses for the app's own index
  if (req.mode === "navigate" || req.destination === "document") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const contentType = (res.headers && res.headers.get("content-type")) || "";
          if (
            res &&
            res.ok &&
            res.type === "basic" &&
            contentType.toLowerCase().includes("text/html") &&
            isAppIndexPath(req.url)
          ) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy));
          }
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  // Cache-first for versioned assets (instant offline support)
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return res;
      });
    })
  );
});
