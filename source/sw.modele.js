// Hors ligne : l'appli est gardée dès la première visite, les images du cours ensuite, chaque PDF dès qu'il a été téléchargé une fois.
// Fichier produit par source/build.py à partir de source/sw.modele.js.
const P = '__PREFIXE__', PAGE = `${P}-page-__VERSION__`, IMG = `${P}-img-__IMGV__`, PDF = `${P}-pdf`;
const BASE = __BASE__;
const IMAGES = __IMAGES__;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(PAGE).then((c) => c.addAll(['./'].concat(BASE).map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(`${P}-`) && ![PAGE, IMG, PDF].includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', (e) => { if (e.data === 'images') e.waitUntil(garderImages()); });
// images prises par petits paquets, sans gêner la page ; ce qui manque sera repris à la prochaine ouverture
async function garderImages() {
  const c = await caches.open(IMG), deja = new Set((await c.keys()).map((r) => new URL(r.url).pathname));
  const reste = IMAGES.filter((u) => !deja.has(new URL(u, self.registration.scope).pathname));
  for (let i = 0; i < reste.length; i += 4) await Promise.all(reste.slice(i, i + 4).map((u) => c.add(u).catch(() => {})));
}
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate') { // page : réseau d'abord, copie gardée si le réseau manque ou traîne
    e.respondWith((async () => {
      const net = fetch(r), g = await (await caches.open(PAGE)).match('./');
      if (!g) return net;
      return Promise.race([net.then((x) => (x.ok ? x : g)), new Promise((ok) => setTimeout(() => ok(g), 5000))]).catch(() => g);
    })());
    return;
  }
  if (u.pathname.includes('/pdf/')) { // PDF : le plus récent si le réseau répond
    e.respondWith((async () => { const c = await caches.open(PDF); try { const x = await fetch(r); if (x.ok) c.put(r, x.clone()); return x; } catch (err) { return (await c.match(r)) || Response.error(); } })());
    return;
  }
  if (u.pathname.includes('/img/')) {
    e.respondWith((async () => { const c = await caches.open(IMG), g = await c.match(r); if (g) return g; const x = await fetch(r); if (x.ok) c.put(r, x.clone()); return x; })());
    return;
  }
  e.respondWith(caches.open(PAGE).then((c) => c.match(r)).then((g) => g || fetch(r)));
});
