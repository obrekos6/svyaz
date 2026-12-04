// Проверка соединения: какие серверы связи открываются из сети человека.
// Ничего не записывает и не входит в аккаунт — только читает служебные адреса.
const TIMEOUT = 15000;
const LIB_SIZE = 222811; // vendor/supabase.js целиком
const CDN_LIB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
const rowsBox = document.getElementById('rows');
const sumEl = document.getElementById('sum');
const againBtn = document.getElementById('again');

// fetch с ограничением по времени (AbortSignal.timeout есть не во всех браузерах)
const get = (url, opts = {}) => {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), TIMEOUT);
  return fetch(url, { cache: 'no-store', ...opts, signal: c.signal })
    .then(async (r) => { const buf = await r.arrayBuffer(); clearTimeout(t); return { status: r.status, ok: r.ok, size: buf.byteLength }; });
};

const why = (e) => (e && e.name === 'AbortError') ? `нет ответа за ${TIMEOUT / 1000} с` : 'не удалось подключиться';

const tests = [
  {
    name: 'Сайт связи', hint: 'GitHub Pages',
    run: async () => {
      const r = await get('vendor/supabase.js');
      if (r.size < LIB_SIZE) throw new Error(`загрузилось ${Math.round(r.size / 1024)} из ${Math.round(LIB_SIZE / 1024)} КБ`);
      return 'загружается полностью';
    },
  },
  {
    name: 'Сервер: вход', hint: 'Supabase (через Cloudflare)', key: 'server',
    run: async () => {
      const r = await get(`${SUPABASE_URL}/auth/v1/health`, { headers: { apikey: SUPABASE_KEY } });
      if (!r.ok) throw new Error(`ответ ${r.status}`);
      return 'отвечает';
    },
  },
  {
    // некоторые провайдеры пропускают только первые ~16 КБ через Cloudflare, а потом соединение «зависает»
    name: 'Сервер: много запросов', hint: 'не «душит» ли провайдер', key: 'server',
    run: async () => {
      // 40 запросов разом идут по одному соединению — так видно, обрывает ли его провайдер
      const N = 40;
      const all = await Promise.all(Array.from({ length: N }, () =>
        get(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } })));
      const bad = all.find((r) => !r.ok);
      if (bad) throw new Error(`ответ ${bad.status}`);
      return `${N} запросов прошли (${Math.round(all.reduce((s, r) => s + r.size, 0) / 1024)} КБ)`;
    },
  },
  {
    name: 'Мгновенные сообщения', hint: 'WebSocket', key: 'server',
    run: () => new Promise((resolve, reject) => {
      const ws = new WebSocket(`${SUPABASE_URL.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(SUPABASE_KEY)}&vsn=1.0.0`);
      const t = setTimeout(() => { ws.close(); reject(Object.assign(new Error(), { name: 'AbortError' })); }, TIMEOUT);
      ws.onopen = () => { clearTimeout(t); ws.close(); resolve('подключается'); };
      ws.onerror = () => { clearTimeout(t); reject(new Error()); };
    }),
  },
  {
    name: 'jsDelivr', hint: 'для сравнения: раньше библиотека грузилась отсюда',
    run: async () => {
      const r = await get(CDN_LIB);
      if (r.size < LIB_SIZE) throw new Error(`загрузилось ${Math.round(r.size / 1024)} из ${Math.round(LIB_SIZE / 1024)} КБ`);
      return 'загружается полностью';
    },
  },
];

function makeRow(test) {
  const el = document.createElement('div');
  el.className = 'row';
  el.innerHTML = '<div class="st">…</div><div class="tx"><b></b><span></span></div><div class="ms"></div>';
  el.querySelector('b').textContent = test.name;
  el.querySelector('span').textContent = test.hint;
  rowsBox.append(el);
  return el;
}

async function runAll() {
  againBtn.disabled = true;
  rowsBox.textContent = '';
  sumEl.textContent = 'Проверяем…';
  sumEl.classList.remove('is-bad');

  const results = await Promise.all(tests.map(async (test) => {
    const el = makeRow(test);
    const t0 = performance.now();
    let ok = true, text;
    try { text = await test.run(); } catch (e) {
      ok = false;
      // TypeError — это «Failed to fetch» / «Load failed»: соединение не установилось
      text = (e && e.name !== 'AbortError' && !(e instanceof TypeError) && e.message) || why(e);
    }
    el.classList.add(ok ? 'ok' : 'bad');
    el.querySelector('.st').textContent = ok ? '✓' : '✕';
    el.querySelector('span').textContent = text;
    el.querySelector('.ms').textContent = `${Math.round(performance.now() - t0)} мс`;
    return { test, ok };
  }));

  const siteOk = results[0].ok;
  const serverOk = results.filter((r) => r.test.key === 'server').every((r) => r.ok);
  if (siteOk && serverOk) {
    sumEl.textContent = 'Всё открывается. Если войти всё равно не получается — отправьте скриншот этой страницы и экрана входа.';
  } else {
    sumEl.classList.add('is-bad');
    sumEl.textContent = !siteOk
      ? 'Сайт связи не загружается из этой сети. Попробуйте другой интернет (Wi‑Fi или мобильный) и отправьте скриншот.'
      : 'Сервер связи недоступен из этой сети — похоже, провайдер его ограничивает. Попробуйте другой интернет (Wi‑Fi или мобильный) и отправьте скриншот.';
  }

  const net = navigator.connection && navigator.connection.effectiveType ? ` · сеть: ${navigator.connection.effectiveType}` : '';
  document.getElementById('meta').textContent = `${new Date().toLocaleString('ru-RU')}${net} · ${navigator.userAgent}`;
  againBtn.disabled = false;
}

againBtn.addEventListener('click', runAll);
runAll();
