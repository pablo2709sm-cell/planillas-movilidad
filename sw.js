/* Guarda la app en el equipo para que abra sin internet. Cambiar VERSION al publicar cambios. */
const VERSION = "planillas-v1.0.3";
const ARCHIVOS = ["./", "index.html", "estilos.css", "app.js", "exportar.js", "datos.js", "manifest.webmanifest",
  "lib/exceljs.min.js", "lib/jspdf.umd.min.js", "lib/jspdf.plugin.autotable.min.js", "img/icon-192.png", "img/icon-512.png", "img/icon-maskable-512.png", "img/apple-touch-icon.png", "img/carsa-movilidad.ico"];
self.addEventListener("install", e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS))); self.skipWaiting(); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSION).map(x => caches.delete(x))))); self.clients.claim(); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
