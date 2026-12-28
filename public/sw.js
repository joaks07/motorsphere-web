// MOTORSPHERE Service Worker v3
// Solo se registra en producción (ver src/app/shell.jsx). Estrategias:
//  · Navegación (HTML)      → network-first: un deploy nuevo se ve en la siguiente carga.
//  · Assets same-origin     → stale-while-revalidate: respuesta rápida desde caché,
//                              refresco en segundo plano (los JS/CSS de Vite ya llevan
//                              hash en el nombre, así que además no colisionan entre builds).
//  · Banderas (flagcdn)     → cache-first en caché aparte: son inmutables, así que una
//                              vez descargadas no vuelven a pedirse. Sin esto, cada
//                              pantalla de clasificación repetía decenas de peticiones.
//  · OpenF1                 → network-first: nunca servir tiempos viejos.
//  · CACHE lleva versión: subirla invalida todo lo anterior vía el evento "activate".
const CACHE = "motorsphere-v3";
const CACHE_FLAGS = "motorsphere-flags-v1";
const STATIC = ["/", "/index.html"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(STATIC))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  // La caché de banderas sobrevive a los deploys: su contenido no cambia nunca
  // y volver a descargarla en cada versión no aporta nada.
  const vigentes = new Set([CACHE, CACHE_FLAGS]);
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => !vigentes.has(k)).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);

  if (req.method !== "GET") return;
  if (url.origin !== location.origin &&
      !url.hostname.endsWith("jsdelivr.net") &&
      !url.hostname.endsWith("openf1.org") &&
      url.hostname !== "flagcdn.com") return;

  // Cache-first para las banderas: un PNG de bandera no cambia, así que la
  // primera visita las descarga y las siguientes salen de disco al instante.
  if (url.hostname === "flagcdn.com") {
    e.respondWith(
      caches.open(CACHE_FLAGS).then(c =>
        c.match(req).then(cached => cached || fetch(req).then(res => {
          if (res.ok) c.put(req, res.clone());
          return res;
        }))
      )
    );
    return;
  }

  // Network-first para OpenF1 (datos en vivo) — nunca servir tiempos viejos.
  if (url.hostname === "api.openf1.org") {
    e.respondWith(
      fetch(req).catch(() => new Response(JSON.stringify([]), {
        headers: { "Content-Type": "application/json" }
      }))
    );
    return;
  }

  // Network-first para navegación/documento: index.html siempre se intenta fresco
  // primero, así un deploy nuevo (con nuevos hashes de assets) se ve de inmediato.
  // Solo cae a caché si no hay red (offline).
  const isNavigation = req.mode === "navigate" ||
    (req.headers.get("accept") || "").includes("text/html");
  if (isNavigation && url.origin === location.origin) {
    e.respondWith(
      fetch(req)
        .then(res => {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(req, clone));
          return res;
        })
        .catch(() => caches.match(req).then(cached => cached || caches.match("/index.html")))
    );
    return;
  }

  // Stale-while-revalidate para el resto de assets same-origin: respuesta rápida
  // desde caché si existe, y se refresca en segundo plano para la próxima visita.
  if (url.origin === location.origin) {
    e.respondWith(
      caches.match(req).then(cached => {
        const network = fetch(req).then(res => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE).then(c => c.put(req, clone));
          }
          return res;
        }).catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  e.respondWith(fetch(req).catch(() => new Response("")));
});
