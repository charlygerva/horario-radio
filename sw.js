// Service worker de Horario Radio (v17)
// La app abre al instante con lo guardado en el celular (no espera a internet).
// Cuando hay versión nueva, se bajan solo los archivos que cambiaron.
const CACHE = "horario-radio";
const FUENTES = "horario-fuentes";
const FILES = {
 "icono-192.png": "355adb5ee9",
 "icono-512.png": "00d2cb79a3",
 "icono-apple-180.png": "8737ab6e54",
 "icono-maskable-512.png": "d89e93c881",
 "index.html": "cdbe519041",
 "manifest.webmanifest": "33c8c7c329",
 "recursos.bin": "ee28a12553"
};
const key = f => f + "?h=" + FILES[f];
self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(Object.keys(FILES).map(async f => {
    if (await c.match(key(f))) return;                       // no cambió: se reutiliza
    const r = await fetch(f, { cache: "reload" });
    if (!r.ok) throw new Error(f + " " + r.status);
    await c.put(key(f), r);
  }))));
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("horario-") && k !== CACHE && k !== FUENTES) await caches.delete(k);   // cachés viejas (solo las de Horario Radio: Telecom Partes comparte dominio)
    const c = await caches.open(CACHE), ok = new Set(Object.keys(FILES).map(f => new URL(key(f), self.registration.scope).href));
    for (const r of await c.keys()) if (!ok.has(r.url)) await c.delete(r);                      // archivos viejos
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url), scope = self.registration.scope;
  const full = url.origin + url.pathname;
  if (full.startsWith(scope)) {
    let f = full.slice(scope.length);
    if (f === "" || f.endsWith("/")) f = "index.html";
    if (FILES[f]) {
      e.respondWith(caches.open(CACHE).then(async c => (await c.match(key(f))) || fetch(f, { cache: "reload" }).then(r => { if (r.ok) c.put(key(f), r.clone()); return r; })));
      return;
    }
  }
  // Letra del título (Google Fonts): se guarda la primera vez y después se usa sin internet
  if (url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com") {
    e.respondWith(caches.open(FUENTES).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === "opaque") c.put(req, r.clone());
      return r;
    }));
  }
});
