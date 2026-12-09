// связь: память на устройстве для файлов. Что однажды загрузилось — фото, HTML-страницы,
// картинки эмодзи, шрифты — берётся из памяти и заново не скачивается (в том числе без сети).
// Сам сайт (index.html, скрипты, стили) здесь не хранится, поэтому обновления приходят как обычно.
const STORES = {
  // имя хранилища → сколько файлов держим (лишние, самые старые, удаляются)
  'svyaz-emoji': 600,
  'svyaz-media': 400,
  'svyaz-pages': 40,
  'svyaz-fonts': 12,
};

// куда класть этот адрес; null — не наше, идёт в сеть как обычно
function storeFor(url) {
  if (url.hostname === 'cdn.jsdelivr.net' && url.pathname.startsWith('/npm/emoji-datasource-')) return 'svyaz-emoji';
  if (url.hostname.endsWith('.supabase.co')) {
    // имена файлов случайные и не переписываются, поэтому сохранённое не устаревает
    const m = /^\/storage\/v1\/object\/public\/(media|html|html-xl)\//.exec(url.pathname);
    if (!m) return null; // данные, вход и всё остальное — всегда из сети
    return m[1] === 'media' ? 'svyaz-media' : 'svyaz-pages';
  }
  if (url.origin === self.location.origin && url.pathname.includes('/fonts/')) return 'svyaz-fonts';
  if (url.origin === self.location.origin && url.pathname.includes('/emoji/')) return 'svyaz-emoji';
  return null;
}

async function trim(name) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - STORES[name])).map((k) => cache.delete(k)));
}

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const name = storeFor(new URL(req.url));
  if (!name) return;
  event.respondWith((async () => {
    const cache = await caches.open(name);
    const hit = await cache.match(req.url);
    if (hit) return hit;
    let res;
    // обычным (не «слепым») запросом: так виден код ответа и ошибки не попадают в память
    try { res = await fetch(req.url, { mode: 'cors', credentials: 'omit' }); } catch (e) { return fetch(req); }
    if (res.status === 200) {
      const copy = res.clone();
      event.waitUntil(cache.put(req.url, copy).then(() => trim(name)).catch(() => {}));
    }
    return res;
  })());
});
