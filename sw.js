// Çevrimdışı önbellek. Dosyaları değiştirince sürüm numarasını artırın.
const SURUM = 'kayip-siir-web-v1';
const TEMEL = ['./', './index.html', './manifest.json', './assets/hero_2d.jpg', './assets/umit_ogretmen.jpg', './assets/giris-kapak.jpg',
  './assets/defne.webp', './assets/kerem.webp', './assets/cin.webp', './assets/parsomen.webp',
  ...['grenze', 'alegreya', 'alegreya-i', 'asans'].flatMap(f => [`./assets/yazi/${f}-latin.woff2`, `./assets/yazi/${f}-latin-ext.woff2`]),
  './assets/icon-192.png', './assets/icon-512.png'];
// Eksik olsalar da kurulum bozulmaz.
const SESLER = Array.from({ length: 17 }, (_, i) => `./assets/ses/soru-${String(i + 1).padStart(2, '0')}.mp3`);
const VIDEOLAR = ['./assets/giris.mp4', './assets/kaybettin.mp4', './assets/kazandin.mp4'];

// Bilerek skipWaiting/claim yok: açık sayfayı devralmak o an oynayan videoyu keser. Yeni sürüm sonraki açılışta geçerli olur.
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(SURUM);
    await c.addAll(TEMEL);
    await Promise.allSettled([...SESLER, ...VIDEOLAR].map(v => c.add(v)));
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('kayip-siir-') && k !== SURUM) await caches.delete(k);
  })());
});

// Video oynatıcı dosyayı parça parça ister; önbellekten doğru parçayı ver.
async function parca(yanit, aralik) {
  const b = await yanit.blob();
  const m = /bytes=(\d*)-(\d*)/.exec(aralik);
  if (!m) return new Response(b, { status: 200, headers: { 'Content-Type': 'video/mp4' } });
  let bas = m[1] === '' ? Math.max(0, b.size - Number(m[2])) : Number(m[1]);
  let son = m[1] === '' || m[2] === '' ? b.size - 1 : Math.min(Number(m[2]), b.size - 1);
  if (bas > son) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.size}` } });
  return new Response(b.slice(bas, son + 1), { status: 206, headers: {
    'Content-Type': yanit.headers.get('Content-Type') || 'video/mp4', 'Accept-Ranges': 'bytes',
    'Content-Range': `bytes ${bas}-${son}/${b.size}`, 'Content-Length': String(son - bas + 1) } });
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const kayit = await caches.match(r.url, { ignoreSearch: true });
    const aralik = r.headers.get('range');
    if (kayit) return aralik ? parca(kayit, aralik) : kayit;
    try { return await fetch(r); } catch { return Response.error(); }
  })());
});
