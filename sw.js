// связь: память на устройстве для файлов. Что однажды загрузилось — фото, HTML-страницы,
// картинки эмодзи, шрифты — берётся из памяти и заново не скачивается (в том числе без сети).
// Сам сайт (index.html, скрипты, стили) здесь не хранится, поэтому обновления приходят как обычно.
const STORES = {
  // имя хранилища → сколько файлов держим (лишние, самые старые, удаляются)
  'svyaz-emoji': 2000, // картинки эмодзи по 2–4 КБ
  'svyaz-media': 800,  // фото из публикаций (сжатые)
  'svyaz-pages': 40,   // HTML-страницы (бывают тяжёлыми)
  'svyaz-fonts': 12,
  'svyaz-vendor': 6,   // библиотека базы, меняется редко
};
// эти файлы кладём в память сразу при установке — они маленькие и нужны всегда
const PRECACHE = [
  ['svyaz-emoji', ['angry', 'cool', 'cry', 'dislike', 'fire', 'heart', 'laugh', 'like', 'love', 'neutral', 'sad', 'smile', 'think'].map((n) => `emoji/${n}.webp`)],
  ['svyaz-vendor', ['vendor/supabase.js']],
];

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
  if (url.origin === self.location.origin && url.pathname.includes('/vendor/')) return 'svyaz-vendor';
  return null;
}

async function trim(name) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - STORES[name])).map((k) => cache.delete(k)));
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  // ошибка одного файла установку не ломает
  event.waitUntil(Promise.all(PRECACHE.map(async ([name, files]) => {
    const cache = await caches.open(name);
    await Promise.all(files.map(async (f) => {
      try {
        const url = new URL(f, self.registration.scope).href;
        if (await cache.match(url)) return;
        const res = await fetch(url, { cache: 'reload' });
        if (res.status === 200) await cache.put(url, res);
      } catch (e) { /* нет сети — докачается при первом обращении */ }
    }));
  })));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const name = storeFor(new URL(req.url));
  if (!name) return;
  event.respondWith((async () => {
    const cache = await caches.open(name);
    const hit = await cache.match(req.url);
    if (hit) {
      // библиотека меняется редко: отдаём из памяти, а свежую версию тихо докачиваем на следующий раз
      if (name === 'svyaz-vendor') {
        event.waitUntil(fetch(req.url, { cache: 'no-cache' }).then((r) => (r.status === 200 ? cache.put(req.url, r) : null)).catch(() => {}));
      }
      return hit;
    }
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
