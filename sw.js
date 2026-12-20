const CACHE = "londres-v4", TILES = "londres-tiles";
const FILES = ["./", "index.html", "app.js", "data.enc.json", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "vendor/maplibre-gl.js", "vendor/maplibre-gl.css"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== TILES).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  // Teselas del mapa: primero lo guardado, si no, de internet (y se guarda)
  if (url.hostname === "tiles.openfreemap.org") {
    e.respondWith(caches.open(TILES).then(c => c.match(e.request.url).then(r => r || fetch(e.request).then(res => { if (res.ok || res.type === "opaque") c.put(e.request.url, res.clone()); return res; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  // Archivos de la app: red primero (para recibir actualizaciones); sin conexión, lo guardado
  e.respondWith(
    fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html")))
  );
});
