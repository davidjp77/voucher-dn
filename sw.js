// Voucher DN: guarda la app en el teléfono para que abra y funcione sin señal.
// Cuando hay señal, busca la versión nueva en segundo plano (queda para la próxima vez que se abra).
var VERSION = 'voucher-dn-3';
// './' y no 'index.html': algunos servidores (por ejemplo Cloudflare Pages) redirigen index.html a la carpeta,
// y una respuesta redirigida no sirve para abrir la app sin señal.
var ARCHIVOS = ['./', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png', 'icono-maskable-512.png', 'icono-apple-180.png'];

// Baja un archivo nuevo (sin usar copias viejas del navegador) y lo guarda; si vino redirigido, guarda una copia limpia.
function guardarLimpio(cache, url) {
  return fetch(url, { cache: 'reload' }).then(function (resp) {
    if (!resp.ok) throw new Error('No se pudo bajar ' + url);
    if (!resp.redirected) return cache.put(url, resp);
    return resp.blob().then(function (b) {
      return cache.put(url, new Response(b, { status: 200, statusText: 'OK', headers: resp.headers }));
    });
  });
}

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (cache) {
    return Promise.all(ARCHIVOS.map(function (u) { return guardarLimpio(cache, u); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (claves) {
    // solo las versiones viejas de esta app (en GitHub Pages, otras apps de la misma cuenta comparten el lugar)
    return Promise.all(claves.filter(function (k) { return k.indexOf('voucher-dn-') === 0 && k !== VERSION; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  var clave = req.mode === 'navigate' ? './' : req;
  // la copia nueva se baja igual, y el teléfono la guarda aunque la pantalla ya haya usado la vieja
  var deLaRed = caches.open(VERSION).then(function (cache) {
    return fetch(req).then(function (resp) {
      if (resp && resp.ok && !resp.redirected) return cache.put(clave, resp.clone()).then(function () { return resp; });
      return resp;
    });
  });
  e.waitUntil(deLaRed.catch(function () {}));
  e.respondWith(caches.open(VERSION).then(function (cache) { return cache.match(clave); }).then(function (guardado) {
    return guardado || deLaRed;
  }));
});
