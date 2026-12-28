// Çevrimdışı önbellek. Dosyaları değiştirince sürüm numarasını artırın.
const SURUM = 'kayip-siir-web-v5';
const TEMEL = ['./', './index.html', './hikaye/', './sonsuz/', './assets/mod-hikaye.jpg', './assets/mod-sonsuz.jpg', './assets/giris-kapak.jpg', './manifest.json', './assets/hero_2d.jpg', './assets/sonsuz-kapak.jpg', './assets/umit_ogretmen.jpg',
  './assets/defne.webp', './assets/kerem.webp', './assets/cin-sevimli.webp', './assets/parsomen.webp',
  ...['grenze', 'alegreya', 'alegreya-i', 'asans'].flatMap(f => [`./assets/yazi/${f}-latin.woff2`, `./assets/yazi/${f}-latin-ext.woff2`]),
  './assets/icon-192.png', './assets/icon-512.png'];

// Bilerek skipWaiting/claim yok: açık sayfayı devralmak oyunu yarıda bozabilir. Yeni sürüm sonraki açılışta geçerli olur.
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(SURUM);
    // 'reload': tarayıcının geçici belleğindeki eski kopyalar yeni önbelleğe girmesin
    await c.addAll(TEMEL.map(u => new Request(u, { cache: 'reload' })));
  })());
});

// Hikâye Modu açılınca videoları ve soru seslerini de sakla (yaklaşık 28 MB; Sonsuz Mod oynayan indirmesin).
const HIKAYE = [...['giris', 'kaybettin', 'kazandin'].map(v => `./assets/${v}.mp4`),
  ...Array.from({ length: 17 }, (_, i) => `./assets/ses/soru-${String(i + 1).padStart(2, '0')}.mp3`)];
self.addEventListener('message', e => {
  if (e.data !== 'hikaye') return;
  e.waitUntil((async () => {
    const c = await caches.open(SURUM);
    await Promise.allSettled(HIKAYE.map(async v => (await c.match(v)) || c.add(v)));
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('kayip-siir-') && k !== SURUM) await caches.delete(k);
  })());
});

// Ses oynatıcı dosyayı parça parça ister; önbellekten doğru parçayı ver.
async function parca(yanit, aralik) {
  const b = await yanit.blob();
  const m = /bytes=(\d*)-(\d*)/.exec(aralik);
  if (!m) return new Response(b, { status: 200, headers: { 'Content-Type': 'audio/mpeg' } });
  let bas = m[1] === '' ? Math.max(0, b.size - Number(m[2])) : Number(m[1]);
  let son = m[1] === '' || m[2] === '' ? b.size - 1 : Math.min(Number(m[2]), b.size - 1);
  if (bas > son) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.size}` } });
  return new Response(b.slice(bas, son + 1), { status: 206, headers: {
    'Content-Type': yanit.headers.get('Content-Type') || 'audio/mpeg', 'Accept-Ranges': 'bytes',
    'Content-Range': `bytes ${bas}-${son}/${b.size}`, 'Content-Length': String(son - bas + 1) } });
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    if (r.mode === 'navigate') { // sayfalar önce ağdan gelsin ki güncellemeler hemen görünsün; ağ yoksa ya da 4 sn'de gelmezse önbellekten
      const y = await Promise.race([fetch(r, { cache: 'no-cache' }).catch(() => null), new Promise(b => setTimeout(b, 4000, null))]);
      if (y && y.ok) return y;
    }
    const kayit = await caches.match(r.url, { ignoreSearch: true });
    const aralik = r.headers.get('range');
    if (kayit) return aralik ? parca(kayit, aralik) : kayit;
    try { return await fetch(r); } catch { return Response.error(); }
  })());
});
