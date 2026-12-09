// =====================================================================
// связь — приложение после входа.
//   ПК: боковое меню слева, лента по центру, рекомендации людей справа,
//       сообщения в две колонки;
//   телефон: шапка с логотипом сверху, меню иконками снизу.
// Публикации — карточки с реакциями-капсулами.
// Использует sb (клиент Supabase) и showScreen из app.js.
// =====================================================================

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const isDesktop = () => window.matchMedia('(min-width: 768px)').matches;

// аватар как в Telegram iOS UI Kit (и в старой связи): цвет из 12 акцентов кита
// по id пользователя + белый градиент сверху (screen, 56%), буква обычной толщины
const KIT_COLORS = ['#FF383C', '#FF8D28', '#FFCC00', '#34C759', '#00C8B3', '#00C3D0', '#00C0E8', '#0088FF', '#6155F5', '#CB30E0', '#FF2D55', '#AC7F5E'];
const colorFor = (seed = '') => {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  return KIT_COLORS[Math.abs(hash) % KIT_COLORS.length];
};
const avatar = (p, size = 32) => {
  const letter = (p?.name || p?.username || '?').trim().charAt(0).toUpperCase();
  const seed = p?.author_id || p?.id || p?.username || '';
  return `<span class="avatar" style="--s:${size}px;--c:${colorFor(seed)}"><span class="ava-l">${esc(letter)}</span></span>`;
};

// галочка подтверждённого аккаунта — значок Telegram (Peer Info / VerifiedIcon), цвета оформления.
// Ставит и снимает только админ (проверяет база).
const VERIFIED_SVG = '<svg viewBox="0 0 56 56" aria-hidden="true"><path fill="currentColor" d="M1.26539 29.9771C1.74019 31.4384 3.00745 32.7056 5.54196 35.2401L6.99942 36.6976V38.7594C6.99942 42.3437 6.99942 44.1359 7.69698 45.5049C8.31057 46.7091 9.28965 47.6882 10.4939 48.3018C11.8629 48.9994 13.6551 48.9994 17.2394 48.9994H19.3012L20.7589 50.4571C23.2934 52.9916 24.5607 54.2588 26.022 54.7336C27.3074 55.1513 28.692 55.1513 29.9774 54.7336C31.4387 54.2588 32.7059 52.9916 35.2404 50.4571L36.6981 48.9994H38.7594C42.3438 48.9994 44.1359 48.9994 45.505 48.3018C46.7092 47.6882 47.6883 46.7091 48.3019 45.5049C48.9994 44.1359 48.9994 42.3437 48.9994 38.7594V36.6981L50.4574 35.2401C52.9919 32.7056 54.2591 31.4384 54.7339 29.9771C55.1516 28.6917 55.1516 27.307 54.7339 26.0217C54.2591 24.5603 52.9919 23.2931 50.4574 20.7586L48.9994 19.3006V17.2394C48.9994 13.655 48.9994 11.8629 48.3019 10.4938C47.6883 9.28959 46.7092 8.31051 45.505 7.69692C44.1359 6.99936 42.3438 6.99936 38.7594 6.99936H36.6981L35.2404 5.54165C32.7059 3.00714 31.4387 1.73989 29.9774 1.26508C28.692 0.847434 27.3074 0.847434 26.022 1.26508C24.5607 1.73989 23.2934 3.00714 20.7589 5.54165L19.3012 6.99936H17.2394C13.6551 6.99936 11.8629 6.99936 10.4939 7.69692C9.28965 8.31051 8.31057 9.28959 7.69698 10.4938C6.99942 11.8629 6.99942 13.655 6.99942 17.2394V19.3011L5.54196 20.7586C3.00745 23.2931 1.74019 24.5603 1.26539 26.0217C0.847736 27.307 0.847736 28.6917 1.26539 29.9771Z"/><path fill="#fff" transform="translate(-4 -4)" d="M23.1972 31.4693C22.2599 30.5321 20.7403 30.5321 19.803 31.4693C18.8658 32.4066 18.8658 33.9262 19.803 34.8635L23.1972 31.4693ZM28.5001 40.1664L26.803 41.8635C27.7403 42.8007 29.2599 42.8007 30.1972 41.8635L28.5001 40.1664ZM44.1972 27.8635C45.1344 26.9262 45.1344 25.4066 44.1972 24.4693C43.2599 23.5321 41.7403 23.5321 40.803 24.4693L44.1972 27.8635ZM19.803 34.8635L26.803 41.8635L30.1972 38.4694L23.1972 31.4693L19.803 34.8635ZM30.1972 41.8635L44.1972 27.8635L40.803 24.4693L26.803 38.4694L30.1972 41.8635Z"/></svg>';
const vbadge = (p) => (p?.verified ? `<span class="vbadge" role="img" aria-label="Подтверждённый аккаунт" title="Подтверждённый аккаунт">${VERIFIED_SVG}</span>` : '');

// логотип связи (Logo.jsx из старой связи)
const LOGO_SVG = '<svg viewBox="1.5 2 25 25" aria-hidden="true"><path d="M8.26 18.1L8.04 18.03L7.82 17.96L7.58 18.03L7.33 18.25L7.07 18.46L6.83 18.65L6.58 18.82L6.34 18.98L6.09 19.12L5.83 19.24L5.57 19.34L5.29 19.43L5 19.49L4.69 19.54L4.36 19.56L4.01 19.56L3.64 19.54L3.77 19.26L3.95 19.05L4.11 18.81L4.25 18.54L4.37 18.26L4.46 17.97L4.53 17.67L4.57 17.36L4.59 17.05L4.59 16.75L4.56 16.46L4.51 16.19L4.44 15.93L4.35 15.7L4.22 15.51L4.09 15.35L3.96 15.18L3.84 15.01L3.72 14.84L3.61 14.67L3.5 14.49L3.4 14.31L3.31 14.13L3.22 13.94L3.13 13.76L3.05 13.57L2.98 13.38L2.92 13.19L2.86 12.99L2.8 12.8L2.76 12.6L2.72 12.4L2.68 12.21L2.65 12.01L2.63 11.81L2.61 11.61L2.6 11.41L2.6 11.21L2.6 11.01L2.61 10.81L2.63 10.61L2.65 10.41L2.68 10.21L2.71 10.01L2.75 9.82L2.8 9.62L2.85 9.43L2.91 9.23L2.98 9.04L3.05 8.85L3.12 8.66L3.21 8.47L3.3 8.29L3.39 8.11L3.49 7.93L3.6 7.75L3.71 7.57L3.83 7.4L3.95 7.23L4.08 7.07L4.21 6.9L4.35 6.74L4.49 6.58L4.64 6.43L4.79 6.28L4.95 6.14L5.11 5.99L5.28 5.85L5.45 5.72L5.62 5.59L5.8 5.46L5.99 5.34L6.17 5.23L6.36 5.11L6.56 5L6.75 4.9L6.96 4.8L7.16 4.71L7.36 4.62L7.57 4.53L7.79 4.46L8 4.38L8.22 4.31L8.43 4.25L8.65 4.19L8.88 4.14L9.1 4.09L9.33 4.05L9.55 4.01L9.78 3.98L10.01 3.95L10.24 3.93L10.47 3.91L10.7 3.9L10.93 3.9L11.16 3.9L11.39 3.91L11.62 3.92L11.85 3.94L12.08 3.96L12.3 3.99L12.53 4.02L12.76 4.06L12.98 4.11L13.2 4.16L13.43 4.21L13.65 4.27L13.86 4.34L14.08 4.41L14.29 4.48L14.5 4.56L14.71 4.65L14.92 4.74L15.12 4.84L15.32 4.94L15.51 5.04L15.71 5.15L15.89 5.27L16.08 5.39L16.26 5.51L16.44 5.64L16.61 5.77L16.78 5.9L16.95 6.04L17.11 6.19L17.26 6.34L17.41 6.49L17.56 6.64L17.7 6.8L17.84 6.96L17.97 7.13L18.1 7.29L17.65 7.3L17.2 7.31L16.75 7.34L16.3 7.39L15.86 7.46L15.42 7.54L14.98 7.65L14.56 7.77L14.13 7.91L13.72 8.07L13.31 8.24L12.92 8.43L12.53 8.64L12.16 8.86L11.79 9.1L11.44 9.35L11.11 9.62L10.78 9.9L10.48 10.19L10.18 10.5L9.91 10.82L9.65 11.15L9.41 11.49L9.18 11.84L8.98 12.2L8.79 12.56L8.62 12.94L8.47 13.32L8.34 13.7L8.24 14.1L8.15 14.49L8.08 14.89L8.03 15.29L8.01 15.69L8 16.1L8.02 16.5L8.05 16.9L8.11 17.3L8.19 17.7L8.28 18.09Z" fill="currentColor" stroke="currentColor" stroke-width="0.5" stroke-linejoin="round"/><path d="M23.69 19.91L23.59 20.11L23.52 20.33L23.47 20.56L23.43 20.82L23.42 21.08L23.43 21.35L23.46 21.62L23.51 21.89L23.58 22.16L23.67 22.42L23.78 22.66L23.92 22.88L24.07 23.09L24.25 23.26L24.45 23.41L24.1 23.44L23.78 23.45L23.48 23.44L23.19 23.41L22.93 23.36L22.67 23.29L22.43 23.21L22.2 23.11L21.97 22.99L21.75 22.86L21.54 22.71L21.32 22.55L21.09 22.37L20.87 22.19L20.63 21.98L20.44 22.05L20.25 22.11L20.05 22.17L19.86 22.23L19.66 22.27L19.46 22.32L19.26 22.36L19.06 22.39L18.85 22.42L18.65 22.45L18.45 22.47L18.24 22.48L18.04 22.49L17.83 22.5L17.63 22.5L17.42 22.5L17.21 22.49L17.01 22.47L16.8 22.45L16.6 22.43L16.4 22.4L16.2 22.37L15.99 22.33L15.8 22.29L15.6 22.24L15.4 22.19L15.21 22.13L15.01 22.07L14.82 22L14.63 21.93L14.45 21.86L14.26 21.78L13.99 21.65L13.73 21.51L13.47 21.37L13.22 21.21L12.97 21.05L12.74 20.87L12.51 20.69L12.29 20.5L12.08 20.31L11.88 20.1L11.69 19.89L11.51 19.67L11.34 19.45L11.19 19.22L11.04 18.99L10.9 18.75L10.78 18.5L10.67 18.25L10.56 18L10.48 17.74L10.4 17.49L10.33 17.22L10.28 16.96L10.24 16.7L10.22 16.43L10.2 16.16L10.2 15.89L10.21 15.63L10.24 15.36L10.27 15.1L10.32 14.83L10.38 14.57L10.46 14.31L10.54 14.05L10.64 13.8L10.75 13.55L10.88 13.3L11.01 13.06L11.15 12.83L11.31 12.6L11.48 12.37L11.65 12.15L11.84 11.94L12.04 11.74L12.25 11.54L12.46 11.35L12.69 11.16L12.92 10.99L13.16 10.82L13.41 10.67L13.67 10.52L13.93 10.38L14.2 10.25L14.39 10.17L14.57 10.09L14.76 10.02L14.95 9.95L15.14 9.89L15.34 9.83L15.53 9.78L15.73 9.73L15.93 9.68L16.13 9.64L16.33 9.61L16.54 9.58L16.74 9.55L16.94 9.53L17.15 9.52L17.35 9.51L17.56 9.5L17.77 9.5L17.97 9.5L18.18 9.51L18.38 9.53L18.59 9.55L18.79 9.57L18.99 9.6L19.2 9.63L19.4 9.67L19.6 9.71L19.79 9.76L19.99 9.81L20.19 9.87L20.38 9.93L20.57 9.99L20.76 10.07L20.95 10.14L21.13 10.22L21.4 10.35L21.67 10.48L21.92 10.63L22.18 10.78L22.42 10.95L22.66 11.12L22.88 11.3L23.1 11.49L23.31 11.69L23.51 11.89L23.7 12.1L23.88 12.32L24.05 12.54L24.21 12.77L24.36 13.01L24.49 13.25L24.62 13.49L24.73 13.74L24.83 13.99L24.92 14.25L25 14.51L25.06 14.77L25.12 15.03L25.16 15.3L25.18 15.56L25.2 15.83L25.2 16.1L25.19 16.36L25.16 16.63L25.13 16.9L25.08 17.16L25.02 17.42L24.94 17.68L24.86 17.94L24.76 18.19L24.65 18.44L24.53 18.69L24.4 18.93L24.25 19.17L24.09 19.4L23.93 19.62L23.75 19.84Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';
$$('.logo').forEach((el) => { el.innerHTML = `<span class="logo-ic">${LOGO_SVG}</span><span class="logo-word">связь</span>`; });

// ---------- цвет оформления (как выбор темы в Telegram): 12 цветов кита ----------
// версия сайта: показывается в настройках
const VERSION = 'v1.2.7 beta';

const ACCENTS = [
  ['Синий', '#0088FF'], ['Голубой', '#00C0E8'], ['Бирюзовый', '#00C3D0'], ['Мятный', '#00C8B3'],
  ['Зелёный', '#34C759'], ['Жёлтый', '#FFCC00'], ['Оранжевый', '#FF8D28'], ['Красный', '#FF383C'],
  ['Розовый', '#FF2D55'], ['Фиолетовый', '#CB30E0'], ['Индиго', '#6155F5'], ['Коричневый', '#AC7F5E'],
];
function applyAccent(c) {
  const root = document.documentElement.style;
  root.setProperty('--blue', c);
  root.setProperty('--accent', c);
  root.setProperty('--accent-blue', c);
}
applyAccent(localStorage.getItem('svyaz-accent') || '#0088FF');

// ---------- свои эмодзи «Связи» (нарисованы на заказ) ----------
// Человек сам выбирает: обычный эмодзи с клавиатуры или свой из панели. Обычные не подменяются.
// В тексте свой эмодзи записан словом в двоеточиях; картинкой он становится только в публикациях.
const SV_EMOJI = [
  ['улыбка', 'smile'], ['смех', 'laugh'], ['плачу', 'cry'], ['грусть', 'sad'], ['нейтрально', 'neutral'],
  ['думаю', 'think'], ['крутой', 'cool'], ['злюсь', 'angry'], ['влюблён', 'love'], ['сердце', 'heart'],
  ['огонь', 'fire'], ['класс', 'like'], ['дизлайк', 'dislike'],
];
const SV_FILES = new Map(SV_EMOJI);
const SV_RE = new RegExp(`:(${SV_EMOJI.map(([n]) => n).join('|')}):`, 'g');
const svImg = (name) => `<img class="emoji sv-emoji" src="emoji/${SV_FILES.get(name)}.webp" alt=":${name}:" draggable="false">`;
// текст публикации: обычные эмодзи — как везде, плюс свои
const postText = (text) => emojify(text).replace(SV_RE, (m, name) => svImg(name));

// ---------- эмодзи как в Telegram: картинки Apple вместо системных ----------
const EMOJI_CDN = 'https://cdn.jsdelivr.net/npm/emoji-datasource-apple@15.1.2/img/apple/64/';
const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const graphemes = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ru', { granularity: 'grapheme' }) : null;
const emojify = (text) => {
  const str = String(text ?? '');
  if (!graphemes || !EMOJI_RE.test(str)) return esc(str);
  let out = '';
  for (const { segment } of graphemes.segment(str)) {
    if (!EMOJI_RE.test(segment)) { out += esc(segment); continue; }
    const cps = [...segment].map((c) => c.codePointAt(0).toString(16));
    const full = cps.join('-');
    const bare = cps.filter((c) => c !== 'fe0f').join('-');
    const alts = [...new Set([bare, bare + '-fe0f'])].filter((x) => x !== full).join(',');
    out += `<img class="emoji" src="${EMOJI_CDN}${full}.png" data-alts="${alts}" alt="${esc(segment)}" draggable="false">`;
  }
  return out;
};
// картинки нет — пробуем другое написание, иначе оставляем обычный символ
document.addEventListener('error', (e) => {
  const img = e.target;
  if (!(img instanceof HTMLImageElement) || !img.classList.contains('emoji')) return;
  const alts = (img.dataset.alts || '').split(',').filter(Boolean);
  if (alts.length) { img.dataset.alts = alts.slice(1).join(','); img.src = EMOJI_CDN + alts[0] + '.png'; }
  else img.replaceWith(document.createTextNode(img.alt));
}, true);

const timeAgo = (iso) => {
  const d = new Date(iso);
  const s = Math.max(0, (Date.now() - d) / 1000);
  if (s < 60) return 'только что';
  if (s < 3600) return `${Math.floor(s / 60)} мин`;
  if (s < 86400) return `${Math.floor(s / 3600)} ч`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} д`;
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
};
const clock = (iso) => new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
const fullDate = (iso) => new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const plural = (n, one, few, many) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};
// счётчики под публикацией — не длиннее 4 знаков: 999, 1240, 31K, 300K, 1,5M, 10M
const short = (n) => n < 1e4 ? String(n) : n < 1e6 ? Math.floor(n / 1e3) + 'K' : n < 1e7 ? (Math.floor(n / 1e5) / 10).toFixed(1).replace('.', ',').replace(',0', '') + 'M' : Math.floor(n / 1e6) + 'M';
const compact = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + ' млн' : n >= 1e4 ? Math.floor(n / 1e3) + ' тыс.' : String(n));

// статичные иконки
$('#user-back').innerHTML = icon('back');
$('#chat-back').innerHTML = icon('back');
$('#chat-more').innerHTML = icon('more');
$('#msg-send').innerHTML = icon('send');
$('#search-ic').innerHTML = icon('search');
$('#search-clear').innerHTML = icon('close');
$('#chat-empty-ic').innerHTML = icon('chats');

// ---------- состояние ----------
const state = {
  me: null, email: '',
  tab: 'feed', feedMode: 'rec',
  openChatId: null, chatChannel: null, inboxChannel: null,
  profiles: new Map(), following: new Set(),
  isAdmin: false,
  social: true, // в базе есть 005_social.sql (ответы, репосты, блокировка)
  media: false,  // в базе есть 006_media.sql (фото и HTML-страницы в публикациях)
  blocked: new Set(), replyTo: null,
};
const cacheProfiles = (rows) => (rows || []).forEach((r) => r && state.profiles.set(r.id, r));

let toastTimer = null;
const toast = (text) => {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('is-shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-shown'), 2200);
};

// ошибка для человека: сработало ограничение частоты в базе — так и говорим
const errText = (error, fallback) =>
  ['PT429', 'PT403', 'PT404'].includes(error?.code) ? (error.message || fallback) : fallback;

const skeleton = (n) => Array.from({ length: n }, () => '<div class="skeleton"><span></span><span></span><span></span></div>').join('');
const empty = (title, text) => `<div class="empty"><b>${esc(title)}</b><span>${esc(text)}</span></div>`;

// =====================================================================
// вход в приложение
// =====================================================================
async function startApp(user) {
  state.email = user.email;
  // уже открывали связь на этом устройстве — показываем сразу из памяти, свежее подгружаем следом
  const saved = readCache(user.id);
  if (saved?.me?.id === user.id && saved.me.username && saved.flags?.social !== false) {
    state.me = saved.me;
    state.media = !!saved.flags?.media;
    state.blocked = new Set(saved.blocked || []);
    restoreCache(saved);
    cacheProfiles([saved.me]);
    showApp();
    refreshMe(user.id);
    return;
  }
  let [{ data: me, error }] = await Promise.all([sb.from('profiles').select(PCOLS).eq('id', user.id).maybeSingle(), loadBlocks(), probeMedia()]);
  if (error && !error.code) {
    // сервер не ответил — пробуем снова; экран входа не показываем: человек уже вошёл
    document.documentElement.classList.add('boot-retry');
    setTimeout(() => startApp(user), 3000);
    return;
  }
  document.documentElement.classList.remove('boot-retry');
  if (error?.code === '42703') {
    // в базе ещё нет галочки (не выполнен 004_admin.sql) — работаем без неё
    PCOLS = PCOLS.replace(',verified', '');
    FCOLS = FCOLS.replace(',verified', '');
    ({ data: me } = await sb.from('profiles').select(PCOLS).eq('id', user.id).maybeSingle());
  }
  if (!me) {
    await sb.from('profiles').upsert({ id: user.id });
    ({ data: me } = await sb.from('profiles').select(PCOLS).eq('id', user.id).maybeSingle());
  }
  state.me = me;
  if (me) restoreCache();
  cacheProfiles([me]);
  checkAdmin();
  if (!me?.username) { openSetup(); return; }
  showApp();
}

// после быстрого запуска из памяти: свежий профиль, блокировки, возможности базы
async function refreshMe(id) {
  let [{ data: me, error }] = await Promise.all([sb.from('profiles').select(PCOLS).eq('id', id).maybeSingle(), loadBlocks(), probeMedia()]);
  if (error?.code === '42703') {
    PCOLS = PCOLS.replace(',verified', '');
    FCOLS = FCOLS.replace(',verified', '');
    ({ data: me } = await sb.from('profiles').select(PCOLS).eq('id', id).maybeSingle());
  }
  checkAdmin();
  if (!me) return; // нет связи — остаёмся на сохранённом
  state.me = me;
  cacheProfiles([me]);
  renderSideMe();
  persist();
}

// админ ли я — решает база (таблица admins); сайт только показывает или прячет пункт в настройках
async function checkAdmin() {
  const { data, error } = await sb.rpc('is_admin');
  state.isAdmin = !error && data === true;
}

function openSetup() {
  $('#setup-name').value = state.me?.name || '';
  $('#setup-username').value = '';
  showScreen($('#setup-screen'));
  setTimeout(() => $('#setup-name').focus({ preventScroll: true }), 50);
}

const USERNAME_RE = /^[a-z0-9_]{3,24}$/;
function shakeBox(box, subtitleEl, text) {
  if (subtitleEl && text) { subtitleEl.textContent = text; subtitleEl.classList.add('is-error'); }
  box.classList.add('is-error');
  box.classList.remove('is-shaking');
  void box.offsetWidth;
  box.classList.add('is-shaking');
  if (navigator.vibrate) navigator.vibrate(60);
  box.querySelector('input,textarea')?.focus();
  setTimeout(() => box.classList.remove('is-shaking'), 500);
  setTimeout(() => box.classList.remove('is-error'), 2000);
}
$('#setup-username').addEventListener('input', (e) => { e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 24); });
$('#setup-screen').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('#setup-btn');
  if (btn.disabled) return;
  const sub = $('#setup-subtitle');
  const name = $('#setup-name').value.trim();
  const username = $('#setup-username').value.trim();
  if (!name) return shakeBox($('#setup-name-box'), sub, 'Введите имя');
  if (!USERNAME_RE.test(username)) return shakeBox($('#setup-username-box'), sub, 'Юзернейм: 3–24 символа, латиница, цифры и _');
  btn.disabled = true;
  const { data, error } = await sb.from('profiles').update({ name, username }).eq('id', state.me.id).select(PCOLS).single();
  btn.disabled = false;
  if (error) return shakeBox($('#setup-username-box'), sub, error.code === '23505' ? 'Этот юзернейм уже занят' : 'Не получилось сохранить. Попробуйте ещё раз');
  state.me = data; cacheProfiles([data]);
  showApp();
});

// =====================================================================
// навигация: ПК — боковое меню с подписями и «я» внизу; телефон — иконки снизу
// =====================================================================
const NAV = [
  { id: 'feed', label: 'Лента', icon: 'feed', iconFill: 'feedFill' },
  { id: 'create', label: 'Создать', icon: 'create', iconFill: 'createFill' },
  { id: 'chats', label: 'Сообщения', icon: 'chats', iconFill: 'chatsFill' },
  { id: 'profile', label: 'Профиль', avatar: true },
];
// у профиля вместо иконки — аватарка; выбранная обводится кольцом
const navBtn = (n, withLabel) => `
  <button type="button" class="nav-item rp" data-nav="${n.id}" aria-label="${n.label}">
    ${n.avatar
      ? `<span class="nav-ic nav-ava">${avatar(state.me, 28)}</span>`
      : `<span class="nav-ic">
          <span class="nav-layer is-line">${icon(n.icon)}</span>
          <span class="nav-layer is-fill">${icon(n.iconFill)}</span>
        </span>`}
    ${withLabel ? `<span class="nav-label">${n.label}</span>` : ''}
  </button>`;

function buildNav() {
  $('#sidenav-items').innerHTML = NAV.map((n) => navBtn(n, true)).join('');
  $('#bottomnav').innerHTML = NAV.map((n) => navBtn(n, false)).join('');
  $$('.nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.nav === state.tab));
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('.nav-item');
  if (!b) return;
  const id = b.dataset.nav;
  if (id === 'create') { openCompose(); return; }
  if (id === 'chats') $$('[data-nav="chats"]').forEach((x) => x.classList.remove('has-dot'));
  selectTab(id);
});
$('#side-me').onclick = () => selectTab('profile');

function renderSideMe() {
  $('#side-me').innerHTML = `${avatar(state.me, 32)}<span class="side-me-text"><b>${esc(state.me.name)}${vbadge(state.me)}</b><span>@${esc(state.me.username)}</span></span>`;
}

// ---------- полоска загрузки сверху (как в Instagram): экран меняется сразу, полоска — пока грузятся данные ----------
// Как в Telegram: если всё загрузилось быстрее 0,3 с, полоски не видно вовсе.
const loadbar = (() => {
  let n = 0, timer = null, shown = false;
  const el = () => $('#loadbar');
  return {
    start() {
      if (n++ > 0) return;
      timer = setTimeout(() => {
        timer = null; shown = true;
        const b = el();
        b.className = 'loadbar'; void b.offsetWidth;
        b.classList.add('is-loading');
      }, 300);
    },
    done() {
      if (n === 0 || --n > 0) return;
      if (timer) { clearTimeout(timer); timer = null; return; }
      if (!shown) return;
      shown = false;
      const b = el();
      b.classList.remove('is-loading');
      b.classList.add('is-done');
    },
  };
})();
async function loading(promise) {
  loadbar.start();
  try { return await promise; } finally { loadbar.done(); }
}

// уже виденное показываем сразу из памяти (как Telegram), свежие данные подтягиваем тихо;
// то, что пришло впервые, появляется мягко (класс .appear)
const cache = {
  feed: {}, grid: new Map(), stats: new Map(), msgs: new Map(), comments: new Map(), people: null,
  time: {}, // ключ → когда последний раз брали из сети
  seen: [], // публикации, уже показанные в «Для Вас» и «Подписках»
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---------- экономия Supabase: каждый запрос, каждый байт и каждое событие realtime на счету ----------
// недавно загруженное в сеть заново не просим
const fresh = (k, ttl) => Date.now() - (cache.time[k] || 0) < ttl;
const stamp = (k) => { cache.time[k] = Date.now(); };
const unstamp = (k) => { delete cache.time[k]; };
const MIN = 60e3;
// берём только нужные поля, а не всё подряд (select *)
let PCOLS = 'id,username,name,bio,verified';
const MEDIA_COLS = ',media_type,media_path,media_w,media_h,media_name,media_size';
let FCOLS = 'id,body,created_at,author_id,username,name,likes,comments,liked,verified,reposts,reposted' + MEDIA_COLS;
let MCOLS = 'id,chat_id,sender_id,body,created_at,reply_to,fwd_from';
let CCOLS = 'id,author_id,body,created_at,parent_id';
const PAGE = 60; // сообщений за раз; более старые — при прокрутке вверх

// профили, которых ещё нет в памяти, — одним запросом
async function needProfiles(ids) {
  const need = [...new Set(ids)].filter((id) => id && !state.profiles.has(id));
  if (!need.length) return;
  const { data } = await sb.from('profiles').select(PCOLS).in('id', need);
  cacheProfiles(data);
}

// ---------- память на устройстве: после перезагрузки всё видно сразу и не скачивается заново ----------
// хранится только в этом браузере, у этого пользователя, и стирается при выходе из аккаунта
const STORE_PREFIX = 'svyaz-cache-v1:';
let persistTimer = null;
let persistOff = false;
function persist() { clearTimeout(persistTimer); persistTimer = setTimeout(saveCache, 800); }
function saveCache() {
  clearTimeout(persistTimer);
  if (!state.me || persistOff) return;
  // отметки «загружали недавно» не храним: после обновления страницы всё запрашивается заново,
  // а сохранённое нужно только чтобы показать экран сразу, не дожидаясь сервера
  const data = {
    feed: cache.feed, seen: cache.seen, people: cache.people,
    grid: [...cache.grid].slice(-20), stats: [...cache.stats].slice(-50), comments: [...cache.comments].slice(-30),
    profiles: [...state.profiles.values()].slice(-300),
    chats: state.chats || null,
    me: state.me, blocked: [...state.blocked], flags: { social: state.social, media: state.media },
    msgs: [...cache.msgs].slice(-30).map(([k, v]) => [k, { list: v.list.slice(-100), complete: !!v.complete && v.list.length <= 100, syncedTo: v.syncedTo }]),
  };
  const key = STORE_PREFIX + state.me.id;
  try { localStorage.setItem(key, JSON.stringify(data)); } catch {
    try { data.msgs = []; data.comments = []; localStorage.setItem(key, JSON.stringify(data)); } catch { /* память браузера заполнена — не сохраняем */ }
  }
}
function readCache(id) {
  try { return JSON.parse(localStorage.getItem(STORE_PREFIX + id) || 'null'); } catch { return null; }
}
function restoreCache(d = readCache(state.me.id)) {
  try {
    if (!d) return;
    cache.time = {};
    cache.feed = d.feed || {};
    cache.seen = d.seen || [];
    cache.people = d.people || null;
    cache.grid = new Map(d.grid || []);
    cache.stats = new Map(d.stats || []);
    cache.comments = new Map(d.comments || []);
    cache.msgs = new Map(d.msgs || []);
    (d.profiles || []).forEach((p) => { if (p && !state.profiles.has(p.id)) state.profiles.set(p.id, p); });
    state.chats = d.chats || null;
  } catch { /* испорченную память просто не используем */ }
}
function clearCache() {
  Object.keys(localStorage).filter((k) => k.startsWith(STORE_PREFIX)).forEach((k) => localStorage.removeItem(k));
  // фото и страницы из публикаций тоже стираем (эмодзи и шрифты — общие, остаются)
  if ('caches' in window) { caches.delete('svyaz-media'); caches.delete('svyaz-pages'); }
}
// файлы (фото, страницы, эмодзи, шрифты) хранит sw.js; работает на https и localhost
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
// просим браузер не стирать сохранённое самому, когда на устройстве не хватает места
// (в Firefox такой запрос вылезает окном с вопросом — там не просим)
setTimeout(() => {
  try {
    if (/firefox/i.test(navigator.userAgent) || !navigator.storage?.persist) return;
    navigator.storage.persisted().then((ok) => { if (!ok) navigator.storage.persist(); }).catch(() => {});
  } catch { /* не поддерживается — ничего страшного */ }
}, 4000);
// ушли со вкладки или закрыли — сохраняем сразу
document.addEventListener('visibilitychange', () => { if (document.hidden) saveCache(); });
// вход больше не действует (вышли на другом устройстве, вход отозван) — стираем память и на экран входа
sb.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT' && !persistOff) { persistOff = true; clearCache(); location.reload(); }
});
window.addEventListener('pagehide', saveCache);
const appear = (el) => { if (!el) return; el.classList.remove('appear'); void el.offsetWidth; el.classList.add('appear'); };

function selectTab(id) {
  const same = state.tab === id;
  state.tab = id;
  closeUser();
  if (state.openChatId && (id !== 'chats' || same)) closeChat();
  $$('.nav-item').forEach((b) => b.classList.toggle('is-active', b.dataset.nav === id));
  $$('.page').forEach((p) => { const on = p.dataset.page === id; p.classList.toggle('is-shown', on); p.inert = !on; });
  document.body.dataset.tab = id;
  const page = $(`.page[data-page="${id}"]`);
  if (same) page.scrollTo({ top: 0, behavior: 'smooth' });
  if (id === 'feed' && (same || !page.dataset.loaded || !fresh('feed-' + state.feedMode, MIN))) loading(loadFeed(same)); // повторное нажатие — обновить
  if (id === 'chats') loading(loadChats());
  if (id === 'profile') loading(renderMyProfile());
}

function showApp() {
  $('#auth').hidden = true;
  $('#app').hidden = false;
  document.body.classList.add('in-app');
  buildNav();
  renderSideMe();
  state.followingReady = loadFollowing();
  selectTab('feed');
  updateChatsDot();
  loadChats(); // один раз при запуске: красная точка у «Сообщений» — по правде, а не по старой памяти
  subscribeInbox();
}

// кого я заблокировал; заодно узнаём, выполнен ли в базе 005_social.sql
async function loadBlocks() {
  const { data, error } = await sb.from('blocks').select('blocked_id');
  if (error) {
    if (['42P01', 'PGRST205', 'PGRST200'].includes(error.code)) {
      state.social = false;
      FCOLS = FCOLS.replace(',reposts,reposted', '');
      MCOLS = 'id,chat_id,sender_id,body,created_at';
      CCOLS = 'id,author_id,body,created_at';
    }
    return;
  }
  state.blocked = new Set((data || []).map((x) => x.blocked_id));
}

// выполнен ли в базе 006_media.sql; limit(0) — в ответе ни одной строки, только «да/нет»
async function probeMedia() {
  const { error } = await sb.from('posts').select('media_path').limit(0);
  if (!error) state.media = true;
  else if (error.code === '42703') { state.media = false; FCOLS = FCOLS.replace(MEDIA_COLS, ''); }
  // нет связи — оставляем как было
}

async function loadFollowing() {
  const { data } = await sb.from('follows').select('following_id').eq('follower_id', state.me.id);
  state.following = new Set((data || []).map((x) => x.following_id));
}

// =====================================================================
// лента
// =====================================================================
const FEED_MODES = [{ id: 'rec', label: 'Для Вас' }, { id: 'follow', label: 'Подписки' }, { id: 'new', label: 'Новое' }];

function buildFeedTabs() {
  const box = $('#feed-tabs');
  box.innerHTML = FEED_MODES.map((m) => `<button type="button" class="feed-tab" data-mode="${m.id}">${m.label}</button>`).join('');
  box.addEventListener('click', (e) => {
    const b = e.target.closest('.feed-tab');
    if (!b || b.dataset.mode === state.feedMode) return;
    state.feedMode = b.dataset.mode;
    loading(loadFeed());
  });
}

let feedToken = 0;
async function loadFeed(force = false) {
  $('.page[data-page="feed"]').dataset.loaded = '1';
  if (!$('#feed-tabs .feed-tab')) buildFeedTabs();
  $$('#feed-tabs .feed-tab').forEach((b) => b.classList.toggle('is-active', b.dataset.mode === state.feedMode));
  const list = $('#feed-list');
  const token = ++feedToken;
  const mode = state.feedMode;
  const cached = cache.feed[mode];
  // загружали меньше минуты назад — в сеть не ходим (обновить — нажать на «Ленту» ещё раз)
  const skip = cached && !force && fresh('feed-' + mode, MIN);
  const mixed = mode !== 'new'; // «Для Вас» и «Подписки» перемешиваются
  // прежний порядок не показываем, если сейчас придёт новый, — иначе лента прыгнет на глазах
  if (cached && (skip || !mixed)) renderFeed(list, mode, cached); else list.innerHTML = skeleton(2);
  loadSuggest();
  if (skip) return;
  let rows = [], error = null;
  if (mode === 'rec') {
    ({ data: rows, error } = await sb.rpc('recommended_feed', { p_limit: 30, p_offset: 0 }).select(FCOLS));
  } else if (mode === 'new') {
    ({ data: rows, error } = await sb.from('post_feed').select(FCOLS).order('created_at', { ascending: false }).limit(30));
  } else {
    await state.followingReady;
    const ids = [...state.following];
    if (ids.length) ({ data: rows, error } = await sb.from('post_feed').select(FCOLS).in('author_id', ids).order('created_at', { ascending: false }).limit(30));
  }
  if (token !== feedToken) return;
  if (error) {
    // нет связи — показываем то, что осталось в памяти
    if (cached) renderFeed(list, mode, cached); else list.innerHTML = empty('Не удалось загрузить ленту', 'Проверьте соединение');
    return;
  }
  stamp('feed-' + mode);
  rows = rows || [];
  if (!mixed && cached && same(cached, rows)) { persist(); return; } // ничего не изменилось — экран не трогаем
  if (mixed) rows = mixFeed(rows, cached);
  cache.feed[mode] = rows;
  renderFeed(list, mode, rows);
  if (mixed || !cached) appear(list);
  persist();
}
// новые для человека — сверху (как пришли), уже виденные — вперемешку; порядок не повторяет прошлый
function mixFeed(rows, prev) {
  const seen = new Set(cache.seen);
  const old = rows.filter((p) => seen.has(p.id));
  for (let i = old.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [old[i], old[j]] = [old[j], old[i]];
  }
  const out = [...rows.filter((p) => !seen.has(p.id)), ...old];
  const ids = (list) => list.map((p) => p.id).join();
  if (prev && out.length > 1 && ids(out) === ids(prev)) out.push(out.shift());
  cache.seen = [...new Set([...cache.seen, ...out.map((p) => p.id)])].slice(-500);
  return out;
}
// ---------- подгрузка при прокрутке: за раз по 30, следующая — когда до конца остаётся ~800 px ----------
const FEED_PAGE = 30;
function feedPage(mode, offset) {
  if (mode === 'rec') return sb.rpc('recommended_feed', { p_limit: FEED_PAGE, p_offset: offset }).select(FCOLS);
  let q = sb.from('post_feed').select(FCOLS);
  if (mode !== 'new') q = q.in('author_id', [...state.following]);
  return q.order('created_at', { ascending: false }).range(offset, offset + FEED_PAGE - 1);
}
// box — список карточек; count — сколько уже показано; load(offset) → { data, error }; stale() — список уже другой
function moreOnScroll(box, count, load, stale) {
  box.querySelector(':scope > .more')?.remove();
  if (count < FEED_PAGE) return; // вся выдача уместилась в первую страницу
  const end = h('<div class="more" aria-hidden="true"><i></i></div>');
  box.appendChild(end);
  const seen = new Set($$('.post', box).map((c) => String(c.dataset.id)));
  let offset = count, busy = false;
  const io = new IntersectionObserver(async (es) => {
    if (busy || !es.some((e) => e.isIntersecting)) return;
    busy = true;
    const { data, error } = await load(offset);
    if (stale() || !end.isConnected) { io.disconnect(); return; }
    if (error) { setTimeout(() => { busy = false; io.unobserve(end); io.observe(end); }, 3000); return; } // нет связи — попробуем ещё раз
    const rows = data || [];
    offset += rows.length;
    rows.filter((r) => !seen.has(String(r.id))).forEach((r) => { seen.add(String(r.id)); box.insertBefore(postCard(r), end); });
    if (rows.length < FEED_PAGE) { io.disconnect(); end.remove(); return; }
    busy = false; io.unobserve(end); io.observe(end); // сразу проверить, не пора ли грузить следующую
  }, { root: box.closest('.page, .overlay-body'), rootMargin: '800px 0px' });
  io.observe(end);
}

function renderFeed(list, mode, rows) {
  if (!rows.length) {
    list.innerHTML = mode === 'follow'
      ? empty('Пока пусто', 'Подпишитесь на кого-нибудь — их публикации появятся здесь')
      : empty('Публикаций пока нет', 'Нажмите «Создать», чтобы написать первую');
    return;
  }
  list.innerHTML = '';
  rows.forEach((p) => list.appendChild(postCard(p)));
  const token = feedToken;
  moreOnScroll(list, rows.length, (o) => feedPage(mode, o), () => token !== feedToken || mode !== state.feedMode);
}

// ---------- публикация: карточка с реакциями-капсулами ----------
function postCard(p) {
  const el = h(`
    <article class="post" data-id="${p.id}">
      <button type="button" class="post-author post-ava" data-user="${p.author_id}" aria-label="Профиль">${avatar(p, 42)}</button>
      <div class="post-main">
        <header class="post-head">
          <div class="post-who">
            <button type="button" class="post-author post-name" data-user="${p.author_id}"></button>
            <span class="post-meta"><span class="post-user"></span><span class="dot">·</span><time datetime="${p.created_at}" title="${fullDate(p.created_at)}">${timeAgo(p.created_at)}</time></span>
          </div>
          <button type="button" class="icon-btn post-more rp" aria-label="Ещё">${icon('more')}</button>
        </header>
        ${p.media_type === 'html' ? mediaHTML(p) : ''}
        <div class="post-body"></div>
        ${p.media_type === 'html' ? '' : mediaHTML(p)}
        <footer class="post-foot">
          <button type="button" class="chip chip-like rp ${p.liked ? 'is-on' : ''}" aria-label="Нравится">
            <span class="chip-ic"><span class="is-line">${icon('heart')}</span><span class="is-fill">${icon('heartFill')}</span></span><span class="chip-n n-likes"></span>
          </button>
          <button type="button" class="chip chip-comment rp" aria-label="Комментарии"><span class="chip-ic">${icon('comment')}</span><span class="chip-n n-comments"></span></button>
          ${p.reposts === undefined ? '' : `<button type="button" class="chip chip-repost rp ${p.reposted ? 'is-on' : ''}" aria-label="Репосты" ${p.author_id === state.me.id ? 'disabled' : ''}><span class="chip-ic">${icon('repost')}</span><span class="chip-n n-reposts"></span></button>`}
          <button type="button" class="chip chip-share rp" aria-label="Поделиться"><span class="chip-ic">${icon('share')}</span></button>
        </footer>
      </div>
    </article>`);
  el.querySelector('.post-name').textContent = p.name || p.username;
  el.querySelector('.post-name').insertAdjacentHTML('beforeend', vbadge(p));
  el.querySelector('.post-user').textContent = '@' + p.username;
  el.querySelector('.post-body').innerHTML = postText(p.body);
  const pf = el.querySelector('.post-file b');
  if (pf) pf.textContent = p.media_name || 'page.html';
  el._post = p;
  renderCounts(el);
  return el;
}

// ---------- вложения: одно фото или одна HTML-страница ----------
// файлы лежат в Supabase Storage; имя у каждого своё и не меняется, поэтому браузер
// хранит их у себя год (Cache-Control) и второй раз не скачивает
// фото (и HTML из версии 1.2.1) — в корзине media, путь «<id>/<файл>»;
// HTML — в корзинах html (до 5 МБ) и html-xl (с галочкой, до 25 МБ), путь «<корзина>/<id>/<файл>»
const splitMedia = (path) => { const m = /^(html|html-xl)\/(.+)$/.exec(path); return m ? [m[1], m[2]] : ['media', path]; };
const mediaUrl = (path) => { const [b, n] = splitMedia(path); return `${SUPABASE_URL}/storage/v1/object/public/${b}/${n}`; };
const removeMedia = (path) => { const [b, n] = splitMedia(path); return sb.storage.from(b).remove([n]); };
const fmtSize = (n) => n < 1024 ? `${n} Б` : n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} КБ` : `${(n / 1048576).toFixed(1).replace('.', ',')} МБ`;

function mediaHTML(p) {
  if (!p.media_path) return '';
  if (p.media_type === 'photo') {
    // в ленте — от 4:5 (вертикальное) до 1.91:1 (широкое), лишнее обрезается; целиком — в просмотре
    const r = Math.min(1.91, Math.max(0.8, (p.media_w || 1) / (p.media_h || 1)));
    return `<button type="button" class="post-photo" aria-label="Открыть фото" style="aspect-ratio:${r.toFixed(4)}"><img src="${esc(mediaUrl(p.media_path))}" alt="" loading="lazy" decoding="async"></button>`;
  }
  if (p.media_type === 'html') {
    return `<button type="button" class="post-file rp" aria-label="Открыть страницу"><span class="pf-ic">${icon('file')}</span>` +
      `<span class="pf-main"><b></b><span class="pf-sub">${p.media_size ? fmtSize(p.media_size) : 'HTML-страница'}</span></span></button>`;
  }
  return '';
}

// фото не загрузилось (удалено или нет сети) — вместо значка «битой» картинки остаётся серая подложка
document.addEventListener('error', (e) => {
  if (e.target.matches?.('.post-photo img')) e.target.style.visibility = 'hidden';
}, true);

// фото целиком: тёмный фон, нажатие или Esc — закрыть
function openPhoto(p) {
  const v = h(`<div class="viewer" role="dialog" aria-label="Фото"><button type="button" class="viewer-x" aria-label="Закрыть">${icon('close')}</button><img alt=""></div>`);
  v.querySelector('img').src = mediaUrl(p.media_path);
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const close = () => {
    document.removeEventListener('keydown', onKey, true);
    v.classList.remove('is-open');
    setTimeout(() => v.remove(), 220);
  };
  v.addEventListener('click', close);
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(v);
  requestAnimationFrame(() => requestAnimationFrame(() => v.classList.add('is-open')));
}

// HTML-страница: скачивается только по нажатию «Открыть», в сжатом виде (gzip), и
// показывается в песочнице frame.html — без доступа к связи, аккаунту и интернету
const htmlCache = new Map(); // только небольшие страницы; большие и так лежат в кэше браузера
const MB = 1048576;
// распаковка с пределом: файл, который «раздувается» сверх лимита, не откроется и не повесит телефон
async function gunzipText(blob, cap) {
  const reader = blob.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const parts = [];
  let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > cap) { reader.cancel(); throw new Error('big'); }
    parts.push(value);
  }
  return new TextDecoder().decode(await new Blob(parts).arrayBuffer());
}
async function openHtml(p) {
  const v = h(`
    <div class="page-viewer" role="dialog">
      <div class="pv-bar">
        <button type="button" class="icon-btn pv-x rp" aria-label="Закрыть">${icon('close')}</button>
        <div class="pv-title"><b></b><span></span></div>
        <span class="pv-ic">${icon('browser')}</span>
      </div>
      <div class="pv-note">Страница от другого человека. Не вводите в ней почту и код из письма.</div>
      <div class="pv-body"><div class="pv-load">Загружаем…</div></div>
    </div>`);
  v.querySelector('.pv-title b').textContent = p.media_name || 'page.html';
  v.querySelector('.pv-title span').textContent = '@' + p.username;
  const body = v.querySelector('.pv-body');
  let onMsg = null;
  const dl = new AbortController();
  const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const close = () => {
    dl.abort(); // закрыли, не дождавшись, — докачивать незачем
    document.removeEventListener('keydown', onKey, true);
    if (onMsg) window.removeEventListener('message', onMsg);
    v.classList.remove('is-open');
    setTimeout(() => v.remove(), 350);
  };
  v.querySelector('.pv-x').addEventListener('click', close);
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(v);
  requestAnimationFrame(() => requestAnimationFrame(() => v.classList.add('is-open')));

  let html = htmlCache.get(p.media_path);
  if (html === undefined) {
    const load = body.querySelector('.pv-load');
    // на скачивание — не меньше 30 с, для больших файлов — исходя из скорости от 20 КБ/с
    const timer = setTimeout(() => dl.abort(), Math.max(30000, (p.media_size || 0) / 20));
    try {
      const r = await fetch(mediaUrl(p.media_path), { signal: dl.signal });
      if (!r.ok) throw new Error(r.status);
      const total = Number(r.headers.get('content-length')) || 0;
      const reader = r.body.getReader();
      const parts = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        got += value.length;
        if (total > 256 * 1024) load.textContent = `Загружаем… ${Math.min(99, Math.round(got / total * 100))}% из ${fmtSize(total)}`;
      }
      if (total > 256 * 1024) load.textContent = 'Открываем…';
      const cap = (splitMedia(p.media_path)[0] === 'html-xl' ? 25 : 5) * MB * 1.01;
      html = await gunzipText(new Blob(parts), cap);
      if (html.length < 2 * MB) htmlCache.set(p.media_path, html);
    } catch (e) {
      if (v.isConnected) body.innerHTML = e.message === 'big'
        ? empty('Страница слишком большая', 'Её нельзя открыть в связи')
        : empty('Не удалось открыть страницу', 'Проверьте соединение и попробуйте ещё раз');
      return;
    } finally { clearTimeout(timer); }
  }
  if (!v.isConnected) return;
  const fr = document.createElement('iframe');
  fr.className = 'pv-frame';
  // без allow-same-origin: у страницы «чужой» адрес, до localStorage связи (а значит и до входа) ей не добраться
  fr.setAttribute('sandbox', 'allow-scripts allow-pointer-lock');
  fr.setAttribute('referrerpolicy', 'no-referrer');
  fr.title = p.media_name || 'HTML-страница';
  onMsg = (e) => {
    if (e.source !== fr.contentWindow || e.data !== 'svyaz:ready') return;
    window.removeEventListener('message', onMsg);
    onMsg = null;
    fr.contentWindow.postMessage(html, '*');
  };
  window.addEventListener('message', onMsg);
  fr.src = 'frame.html';
  body.replaceChildren(fr);
}

// ---------- сжатие перед отправкой: чем меньше файл, тем меньше тратится лимит ----------
const PHOTO_SIDE = 1080;          // длинная сторона фото, px
const PHOTO_TARGET = 100 * 1024;  // стараемся уложиться в 100 КБ
const FILE_MAX = 290 * 1024;      // жёсткий предел (в базе — 300 КБ)
// исходный HTML: у аккаунтов с галочкой — до 25 МБ, у остальных — до 5 МБ (сжатый получится меньше)
const htmlLimit = () => (state.me?.verified ? 25 : 5) * 1048576;
const htmlBucket = () => state.me?.verified ? 'html-xl' : 'html';
const BUCKET_MAX = { html: 5505024, 'html-xl': 27525120 }; // пределы корзин в базе (сжатый файл)
let webpOK;
const canWebp = () => {
  if (webpOK === undefined) {
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    webpOK = c.toDataURL('image/webp').startsWith('data:image/webp');
  }
  return webpOK;
};
const toBlob = (cv, type, q) => new Promise((res) => cv.toBlob(res, type, q));
async function decodeImage(file) {
  try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { /* ниже — через <img> */ }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally { URL.revokeObjectURL(url); }
}
async function compressPhoto(file) {
  const src = await decodeImage(file);
  const W = src.width, H = src.height;
  const type = canWebp() ? 'image/webp' : 'image/jpeg';
  let scale = Math.min(1, PHOTO_SIDE / Math.max(W, H));
  let best = null;
  for (let step = 0; step < 3; step++) {
    const w = Math.max(1, Math.round(W * scale)), hh = Math.max(1, Math.round(H * scale));
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = hh;
    const ctx = cv.getContext('2d');
    if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, hh); } // у JPEG нет прозрачности
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, w, hh);
    for (const q of [0.72, 0.62, 0.52, 0.42]) {
      const blob = await toBlob(cv, type, q);
      if (!blob) continue;
      if (!best || blob.size < best.blob.size) best = { blob, w, h: hh };
      if (blob.size <= PHOTO_TARGET) { src.close?.(); return { ...best, type }; }
    }
    scale *= 0.8;
  }
  src.close?.();
  if (!best || best.blob.size > FILE_MAX) throw new Error('big');
  return { ...best, type };
}
// сжатие потоком: файл не превращается в строку целиком, даже 25 МБ сжимаются быстро
async function gzipBlob(blob) {
  const gz = await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob();
  // тип обязателен: для файлов библиотека не смотрит на contentType при отправке, а берёт тип самого файла,
  // а без него хранилище считает его «application/octet-stream» и отклоняет
  return gz.slice(0, gz.size, 'application/gzip');
}
// crypto.randomUUID есть только на https — для проверки по локальной сети делаем сами
const uuid = () => crypto.randomUUID ? crypto.randomUUID()
  : ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
const uploadErr = (error) => {
  const m = error?.message || '';
  if (/row-level security|unauthorized|403/i.test(m)) return 'Лимит файлов на сегодня исчерпан. Попробуйте позже';
  if (/exceeded|too large|size/i.test(m)) return 'Файл слишком большой';
  if (/abort/i.test(m)) return 'Файл не успел загрузиться. Попробуйте интернет побыстрее';
  return 'Не получилось загрузить файл';
};
function renderCounts(el) {
  const p = el._post;
  el.querySelector('.n-likes').textContent = p.likes ? short(p.likes) : '';
  el.querySelector('.n-comments').textContent = p.comments ? short(p.comments) : '';
  const r = el.querySelector('.n-reposts');
  if (r) r.textContent = p.reposts ? short(p.reposts) : '';
}

document.addEventListener('click', (e) => {
  const card = e.target.closest('.post');
  if (!card?._post) return;
  const p = card._post;
  if (e.target.closest('.post-author')) { openUser(p.author_id, card.querySelector('.post-ava')); return; }
  if (e.target.closest('.post-photo')) { openPhoto(p); return; }
  if (e.target.closest('.post-file')) { openHtml(p); return; }
  if (e.target.closest('.chip-like')) { toggleLike(p); return; }
  if (e.target.closest('.chip-comment')) { openPost(p); return; }
  if (e.target.closest('.chip-repost')) { toggleRepost(p); return; }
  if (e.target.closest('.chip-share')) { sharePost(p); return; }
  if (e.target.closest('.post-more')) postMenu(p, e.target.closest('.post-more'));
});
document.addEventListener('dblclick', (e) => {
  const body = e.target.closest('.post .post-body');
  if (!body) return;
  const p = body.closest('.post')._post;
  if (!p.liked) toggleLike(p);
  const heart = h(`<span class="big-heart">${icon('heartFill')}</span>`);
  body.appendChild(heart);
  setTimeout(() => heart.remove(), 750);
});

// ---------- репост (как в TikTok): публичный, виден во вкладке «Репосты» профиля ----------
const repostBusy = new Set();
async function toggleRepost(p) {
  if (p.author_id === state.me.id || repostBusy.has(p.id)) return;
  repostBusy.add(p.id);
  const on = !p.reposted;
  setRepost(p, on);
  const { error } = on
    ? await sb.from('reposts').insert({ user_id: state.me.id, post_id: p.id })
    : await sb.from('reposts').delete().eq('user_id', state.me.id).eq('post_id', p.id);
  repostBusy.delete(p.id);
  if (error && error.code !== '23505') { setRepost(p, !on); toast(errText(error, 'Не получилось')); return; }
  toast(on ? 'Репост — в Вашем профиле' : 'Репост отменён');
  // своя вкладка «Репосты» — правим память сами, без запроса
  const key = 'r:' + state.me.id;
  const list = cache.grid.get(key);
  if (list) cache.grid.set(key, on ? [{ ...p }, ...list.filter((x) => x.id !== p.id)] : list.filter((x) => x.id !== p.id));
  persist();
}
function setRepost(p, on) {
  p.reposted = on;
  p.reposts = Math.max(0, (p.reposts || 0) + (on ? 1 : -1));
  // одна публикация может лежать в нескольких списках памяти — правим везде
  const fix = (x) => { if (x.id === p.id && x !== p) { x.reposted = p.reposted; x.reposts = p.reposts; } };
  Object.values(cache.feed).forEach((rows) => rows.forEach(fix));
  cache.grid.forEach((rows) => rows.forEach(fix));
  $$(`.post[data-id="${p.id}"]`).forEach((card) => {
    card._post.reposted = p.reposted; card._post.reposts = p.reposts;
    card.querySelector('.chip-repost')?.classList.toggle('is-on', on);
    renderCounts(card);
  });
}

function sharePost(p) {
  const text = `${p.name || p.username} в связи:\n${p.body}`;
  if (navigator.share) navigator.share({ text }).catch(() => {});
  else { navigator.clipboard?.writeText(text); toast('Текст публикации скопирован'); }
}

// ---------- маленькое всплывающее меню у кнопки (контекстное меню кита) ----------
// cover — меню раскрывается прямо из кнопки, накрывая её (как «⋯» в шапке переписки Telegram)
function popMenu(anchor, items, align = 'right', cover = false) {
  $$('.pop-wrap').forEach((x) => { x._pop?.anchor?.classList.remove('pop-source'); x.remove(); });
  const wrap = h(`<div class="pop-wrap"><div class="pop" role="menu"></div></div>`);
  const menu = wrap.firstElementChild;
  items.forEach((it, i) => {
    // толстая полоса-разделитель одна: после главного пункта, а если такого нет — перед опасными
    const grouped = items.some((x) => x.group);
    if (i && (items[i - 1].group || (!grouped && it.danger && !items[i - 1].danger))) menu.appendChild(h('<div class="pop-sep" role="separator"></div>'));
    const b = h(`<button type="button" class="pop-item ${it.danger ? 'is-danger' : ''}" role="menuitem"><span></span>${icon(it.icon)}</button>`);
    b.firstElementChild.textContent = it.label;
    b.onclick = () => { closePop(); it.onClick(); };
    menu.appendChild(b);
  });
  document.body.appendChild(wrap);
  const r = anchor.getBoundingClientRect();
  const mw = menu.offsetWidth, mh = menu.offsetHeight;
  // маленькая кнопка (точки, скрепка) сама «растекается» в панель; у крупных объектов меню встаёт рядом
  const morph = r.width <= 60 && r.height <= 60;
  const down = (morph ? r.top : r.bottom + 6) + mh < window.innerHeight - 8 || (cover && !morph);
  const top = morph ? (down ? r.top : r.bottom - mh) : cover ? r.top : down ? r.bottom + 6 : r.top - 6 - mh;
  const left = Math.max(8, Math.min(align === 'left' ? r.left : r.right - mw, window.innerWidth - mw - 8));
  menu.style.top = Math.max(8, top) + 'px';
  menu.style.left = left + 'px';
  menu.style.transformOrigin = morph ? `${align} ${down ? 'top' : 'bottom'}`
    : `${r.left + r.width / 2 - left}px ${r.top + r.height / 2 - top}px`;
  const sx = morph ? r.width / mw : 0.3, sy = morph ? r.height / mh : 0.3;
  const from = `scale(${sx}, ${sy})`;
  wrap._pop = { anchor, from };
  anchor.setAttribute('aria-haspopup', 'menu');
  anchor.setAttribute('aria-expanded', 'true');
  wrap.addEventListener('click', (e) => { if (e.target === wrap) closePop(); });
  wrap.classList.add('is-open');
  if (reduceMotion()) return;
  if (morph) anchor.classList.add('pop-source');
  // спокойно вырастает из кнопки: без отскока, с плавным торможением
  menu.animate([
    { transform: from, borderRadius: `${mw / 2}px / ${mh / 2}px`, opacity: 0.4 },
    { transform: 'none', borderRadius: '28px', opacity: 1 },
  ], { duration: 220, easing: 'cubic-bezier(0.2, 0, 0, 1)' });
  [...menu.children].forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 50, easing: 'ease-out', fill: 'backwards' }));
}
function closePop() {
  const w = $('.pop-wrap');
  if (!w || w.classList.contains('is-closing')) return;
  w.classList.remove('is-open');
  w.classList.add('is-closing');
  const { anchor, from } = w._pop || {};
  anchor?.setAttribute('aria-expanded', 'false');
  // кнопку возвращаем, только если из неё уже не открыли новое меню
  const free = () => { if (!$$('.pop-wrap.is-open').some((x) => x._pop?.anchor === anchor)) anchor?.classList.remove('pop-source'); };
  const done = () => { w.remove(); free(); };
  if (!from || reduceMotion()) { done(); return; }
  // панель стекает обратно в кнопку
  w.firstElementChild.animate([{ transform: 'none', opacity: 1 }, { transform: from, opacity: 0 }],
    { duration: 150, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
  setTimeout(free, 100);
  setTimeout(done, 150);
}

// ---------- подтверждение — «Action Sheet» кита: карточка снизу, кнопки-капсулы ----------
function confirmBox({ title, text = '', ok, danger = false, onOk }) {
  closePop();
  const wrap = h(`
    <div class="alert-wrap">
      <div class="alert" role="alertdialog">
        <div class="alert-body"><b></b><p></p></div>
        <div class="alert-actions">
          <button type="button" class="alert-btn ${danger ? 'is-danger' : 'is-accent'}" data-a="ok"></button>
          <button type="button" class="alert-btn is-cancel" data-a="cancel">Отмена</button>
        </div>
      </div>
    </div>`);
  wrap.querySelector('b').textContent = title;
  wrap.querySelector('p').textContent = text;
  if (!text) wrap.querySelector('p').remove();
  wrap.querySelector('[data-a="ok"]').textContent = ok;
  const close = () => { wrap.classList.remove('is-open'); setTimeout(() => wrap.remove(), 200); };
  wrap.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (e.target === wrap || a === 'cancel') close();
    if (a === 'ok') { close(); onOk(); }
  });
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add('is-open'));
}
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if ($('.pop-wrap')) closePop();
  const a = $('.alert-wrap.is-open');
  if (a) a.querySelector('[data-a="cancel"]').click();
});

function postMenu(p, anchor) {
  const mine = p.author_id === state.me.id;
  const items = p.body ? [{ label: 'Копировать текст', icon: 'copy', onClick: () => { navigator.clipboard?.writeText(p.body); toast('Скопировано'); } }] : [];
  if (!mine && p.reposts !== undefined) items.unshift({ label: p.reposted ? 'Отменить репост' : 'Репост', icon: 'repost', onClick: () => toggleRepost(p) });
  if (!mine) items.push({ label: 'Профиль автора', icon: 'profile', onClick: () => openUser(p.author_id) });
  if (!mine && state.isAdmin) items.push({ label: 'Удалить как админ', icon: 'trashLine', danger: true, onClick: () => confirmBox({
    title: 'Удалить чужую публикацию?', text: `Автор — @${p.username}. Её нельзя будет восстановить.`, ok: 'Удалить', danger: true, onOk: () => deletePost(p),
  }) });
  if (mine) items.push({ label: 'Удалить', icon: 'trashLine', danger: true, onClick: () => confirmBox({
    title: 'Удалить публикацию?', text: 'Её нельзя будет восстановить.', ok: 'Удалить', danger: true, onOk: () => deletePost(p),
  }) });
  popMenu(anchor, items);
}
async function deletePost(p) {
  const { error, count } = await sb.from('posts').delete({ count: 'exact' }).eq('id', p.id);
  if (error || count === 0) { toast('Не получилось удалить'); return; }
  if (p.media_path) removeMedia(p.media_path); // файл больше не нужен — освобождаем место
  Object.keys(cache.feed).forEach((m) => { cache.feed[m] = cache.feed[m].filter((x) => x.id !== p.id); });
  cache.grid.forEach((rows, k) => cache.grid.set(k, rows.filter((x) => x.id !== p.id)));
  const st = cache.stats.get(p.author_id);
  if (st) st.posts = Math.max(0, st.posts - 1);
  persist();
  $$(`.post[data-id="${p.id}"]`).forEach((c) => {
    const list = c.parentElement;
    c.remove();
    if (list && !list.querySelector('.post')) list.innerHTML = empty('Публикаций пока нет', '');
  });
  toast('Публикация удалена');
}

const likeBusy = new Set();
async function toggleLike(p) {
  if (likeBusy.has(p.id)) return;
  likeBusy.add(p.id);
  p.liked = !p.liked;
  p.likes = (p.likes || 0) + (p.liked ? 1 : -1);
  syncLike(p, true);
  const { error } = p.liked
    ? await sb.from('likes').insert({ post_id: p.id, user_id: state.me.id })
    : await sb.from('likes').delete().eq('post_id', p.id).eq('user_id', state.me.id);
  likeBusy.delete(p.id);
  if (error && error.code !== '23505') {
    p.liked = !p.liked; p.likes += p.liked ? 1 : -1;
    syncLike(p, false);
    toast(errText(error, 'Нет соединения'));
  }
}
function syncLike(p, pop) {
  $$(`.post[data-id="${p.id}"]`).forEach((card) => {
    card._post.liked = p.liked; card._post.likes = p.likes;
    const btn = card.querySelector('.chip-like');
    btn.classList.toggle('is-on', p.liked);
    btn.classList.remove('is-pop'); void btn.offsetWidth;
    if (pop && p.liked) btn.classList.add('is-pop');
    renderCounts(card);
  });
}

// ---------- люди в связи: один список на рекомендации справа и на пустой поиск, из сети — раз в 5 минут ----------
let peopleReq = null;
async function getPeople() {
  if (cache.people && fresh('people', 5 * MIN)) return cache.people;
  peopleReq = peopleReq || sb.from('profiles').select(PCOLS).not('username', 'is', null).order('created_at', { ascending: false }).limit(30)
    .then(({ data, error }) => {
      peopleReq = null;
      if (!error) { cache.people = data || []; stamp('people'); cacheProfiles(data); persist(); }
      return cache.people || [];
    });
  return peopleReq;
}
const others = (rows) => (rows || []).filter((p) => p.id !== state.me.id);

// ---------- рекомендации людей справа (ПК) ----------
async function loadSuggest() {
  const box = $('#suggest');
  if (!isDesktop()) return;
  const draw = (rows) => {
    const people = others(rows).filter((p) => !state.following.has(p.id)).slice(0, 5);
    box.innerHTML = `
    <button type="button" class="person is-me" data-user="${state.me.id}">
      ${avatar(state.me, 44)}<span class="person-main"><b>${esc(state.me.username)}${vbadge(state.me)}</b><span class="muted">${esc(state.me.name)}</span></span>
    </button>
    ${people.length ? '<div class="suggest-title">Рекомендации для Вас</div>' : ''}
    ${people.map((p) => `
      <div class="person">
        <button type="button" class="person-link" data-user="${p.id}">${avatar(p, 44)}<span class="person-main"><b>${esc(p.username)}${vbadge(p)}</b><span class="muted">${esc(p.name || '')}</span></span></button>
        <button type="button" class="text-btn follow-link" data-follow="${p.id}">Подписаться</button>
      </div>`).join('')}
    <p class="suggest-foot">© 2026 связь</p>`;
  };
  const before = cache.people;
  if (before) draw(before);
  if (before && fresh('people', 5 * MIN)) return;
  const rows = await getPeople();
  if (!before || !same(rows, before)) draw(rows);
}

// своя подписка/отписка — счётчик «подписки» у себя правим сами, без запроса
const bumpFollowing = (on) => {
  const s = cache.stats.get(state.me.id);
  if (s) s.following += on ? 1 : -1;
  flistCache.delete('following:' + state.me.id);
  // ленты «Подписки» и «Для Вас» зависят от подписок — при следующем показе загрузим заново
  unstamp('feed-follow');
  unstamp('feed-rec');
  // открыта лента «Подписки» — обновляем сразу
  if (state.tab === 'feed' && state.feedMode === 'follow') loading(loadFeed(true));
  persist();
};

document.addEventListener('click', async (e) => {
  const u = e.target.closest('[data-user]');
  if (u && !e.target.closest('.post')) { openUser(u.dataset.user, u); return; }
  const f = e.target.closest('[data-follow]');
  if (f) {
    const id = f.dataset.follow;
    const on = !state.following.has(id);
    f.disabled = true;
    const { error } = on
      ? await sb.from('follows').insert({ follower_id: state.me.id, following_id: id })
      : await sb.from('follows').delete().eq('follower_id', state.me.id).eq('following_id', id);
    f.disabled = false;
    if (error) { toast(errText(error, 'Не получилось')); return; }
    on ? state.following.add(id) : state.following.delete(id);
    bumpFollowing(on);
    f.textContent = on ? 'Вы подписаны' : 'Подписаться';
    f.classList.toggle('is-muted', on);
  }
});

// шапка полноэкранной шторки (кит, Sheet - Full Screen): крестик · заголовок · акцентная кнопка
const sheetBar = (title, ok = '') => `
  <div class="sheet-bar">
    <button type="button" class="sb-btn sb-close" data-close aria-label="Закрыть"><span class="sb-circle">${icon('close')}</span></button>
    <b class="sb-title">${title}</b>
    ${ok || '<span class="sb-space"></span>'}
  </div>`;
const okBtn = (id, label, ic = 'send', attrs = '') =>
  `<button type="submit" class="sb-btn sb-ok" id="${id}" aria-label="${label}" ${attrs}><span class="sb-circle">${icon(ic)}</span></button>`;

// ---------- создать публикацию ----------
function openCompose() {
  openSheet(`
    <form class="compose" id="compose-form">
      ${sheetBar('Новая публикация', okBtn('compose-send', 'Опубликовать', 'send', 'disabled'))}
      <div class="compose-row">
        <div class="compose-who">${avatar(state.me, 32)}<b>${esc(state.me.username)}${vbadge(state.me)}</b></div>
        <textarea id="compose-text" maxlength="2000" placeholder="Что нового?" rows="6"></textarea>
        <div class="compose-preview" id="compose-preview" aria-label="Как будет выглядеть" hidden></div>
        <div class="compose-att" id="compose-att" hidden></div>
        <div class="sv-panel" id="sv-panel" hidden>${SV_EMOJI.map(([n]) => `<button type="button" class="rp" data-sv="${n}" aria-label="${n}">${svImg(n)}</button>`).join('')}</div>
        <div class="compose-tools">
          <span class="compose-btns">
          ${state.media ? `<button type="button" class="icon-btn compose-attach rp" id="compose-attach" aria-label="Прикрепить">${icon('attach')}</button>` : ''}
          <button type="button" class="icon-btn sv-toggle rp" id="sv-toggle" aria-label="Эмодзи Связи" aria-expanded="false">${svImg('улыбка')}</button>
          </span>
          <div class="compose-count" id="compose-count">0/2000</div>
        </div>
        <input type="file" id="compose-photo" accept="image/*" hidden>
        <input type="file" id="compose-html" accept=".html,.htm,text/html" hidden>
      </div>
    </form>`);
  const ta = $('#compose-text');
  const send = $('#compose-send');
  const attBox = $('#compose-att');
  let att = null;      // { kind: 'photo' | 'html', blob, type, ext, w, h, name, size }
  let attBusy = false; // идёт сжатие
  let attToken = 0;
  const update = () => { send.disabled = attBusy || (!ta.value.trim() && !att); };
  const showAtt = () => {
    attBox.hidden = !att && !attBusy;
    if (attBusy) { attBox.innerHTML = '<div class="att-busy">Сжимаем…</div>'; return; }
    if (!att) { attBox.innerHTML = ''; return; }
    if (att.kind === 'photo') {
      attBox.innerHTML = `<div class="att-photo"><img alt=""><span class="att-size">${fmtSize(att.blob.size)}</span><button type="button" class="att-x" aria-label="Убрать фото">${icon('close')}</button></div>`;
      const img = attBox.querySelector('img');
      img.src = URL.createObjectURL(att.blob);
      img.onload = () => URL.revokeObjectURL(img.src);
    } else {
      attBox.innerHTML = `<div class="att-file"><span class="pf-ic">${icon('file')}</span><span class="pf-main"><b></b><span class="pf-sub">${fmtSize(att.size)} → ${fmtSize(att.blob.size)} после сжатия</span></span><button type="button" class="att-x" aria-label="Убрать файл">${icon('close')}</button></div>`;
      attBox.querySelector('b').textContent = att.name;
    }
  };
  attBox.addEventListener('click', (e) => { if (e.target.closest('.att-x')) { att = null; attToken++; showAtt(); update(); } });
  const pick = async (kind, file) => {
    if (!file) return;
    const token = ++attToken;
    att = null; attBusy = true; showAtt(); update();
    let next = null, err = '';
    try {
      if (kind === 'photo') {
        const r = await compressPhoto(file);
        next = { kind, blob: r.blob, type: r.type, ext: r.type === 'image/webp' ? 'webp' : 'jpg', w: r.w, h: r.h };
      } else {
        const bucket = htmlBucket();
        if (!/\.html?$/i.test(file.name)) err = 'Можно прикрепить только .html-файл';
        else if (!file.size) err = 'Файл пустой';
        else if (file.size > htmlLimit()) err = state.me.verified ? 'HTML-файл больше 25 МБ' : 'HTML-файл больше 5 МБ. С галочкой можно до 25 МБ';
        else {
          const blob = await gzipBlob(file);
          if (blob.size > BUCKET_MAX[bucket]) err = 'Файл слишком большой даже после сжатия';
          else next = { kind, blob, type: 'application/gzip', ext: 'html.gz', bucket, name: file.name.slice(0, 100), size: file.size };
        }
      }
    } catch (e2) {
      err = kind === 'photo' ? 'Не получилось открыть фото. Попробуйте другое (JPG или PNG)' : 'Не получилось прочитать файл';
    }
    if (token !== attToken) return; // за это время выбрали другой файл или убрали вложение
    attBusy = false; att = next; showAtt(); update();
    if (err) toast(err);
  };
  if (state.media) {
    const photoIn = $('#compose-photo'), htmlIn = $('#compose-html');
    photoIn.addEventListener('change', () => { pick('photo', photoIn.files[0]); photoIn.value = ''; });
    htmlIn.addEventListener('change', () => { pick('html', htmlIn.files[0]); htmlIn.value = ''; });
    $('#compose-attach').addEventListener('click', (e) => popMenu(e.currentTarget, [
      { label: 'Фото', icon: 'image', onClick: () => photoIn.click() },
      { label: 'HTML-страница', icon: 'file', onClick: () => htmlIn.click() },
    ], 'left'));
  }
  const preview = $('#compose-preview');
  const onText = () => {
    update();
    $('#compose-count').textContent = `${ta.value.length}/2000`;
    // свой эмодзи в поле виден словом — ниже показываем, как будет в публикации
    SV_RE.lastIndex = 0;
    preview.hidden = !SV_RE.test(ta.value);
    SV_RE.lastIndex = 0;
    if (!preview.hidden) preview.innerHTML = postText(ta.value);
  };
  ta.addEventListener('input', onText);
  const panel = $('#sv-panel');
  $('#sv-toggle').addEventListener('click', (e) => {
    panel.hidden = !panel.hidden;
    e.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
  });
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sv]');
    if (!b) return;
    const token = `:${b.dataset.sv}:`;
    if (ta.value.length - (ta.selectionEnd - ta.selectionStart) + token.length > ta.maxLength) return;
    ta.setRangeText(token, ta.selectionStart, ta.selectionEnd, 'end');
    onText();
  });
  setTimeout(() => ta.focus(), 260);
  $('#compose-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = ta.value.trim();
    if ((!body && !att) || send.disabled) return;
    send.disabled = true;
    send.classList.add('is-busy');
    const fail = (text) => { send.classList.remove('is-busy'); update(); toast(text); };
    // сначала файл, потом публикация со ссылкой на него (база проверит, что файл на месте)
    let media = {};
    if (att) {
      const bucket = att.bucket || 'media';
      const name = `${state.me.id}/${uuid()}.${att.ext}`;
      const path = bucket === 'media' ? name : `${bucket}/${name}`;
      if (att.blob.size > MB) toast(`Загружаем ${fmtSize(att.blob.size)}…`);
      const { error: upErr } = await sb.storage.from(bucket).upload(name, att.blob, { contentType: att.type, cacheControl: '31536000', upsert: false });
      if (upErr) { fail(uploadErr(upErr)); return; }
      media = att.kind === 'photo'
        ? { media_type: 'photo', media_path: path, media_w: att.w, media_h: att.h }
        : { media_type: 'html', media_path: path, media_name: att.name, media_size: att.size };
    }
    const { data: row, error } = await sb.from('posts').insert({ author_id: state.me.id, body, ...media })
      .select('id,body,created_at' + (att ? MEDIA_COLS : '')).single();
    if (error) {
      if (media.media_path) removeMedia(media.media_path); // публикации нет — файл не нужен
      fail(errText(error, 'Не получилось опубликовать'));
      return;
    }
    closeSheet();
    toast('Публикация опубликована');
    // своя публикация известна целиком — кладём её в ленту и профиль сами, ничего не скачивая заново
    const post = { ...row, author_id: state.me.id, username: state.me.username, name: state.me.name, likes: 0, comments: 0, liked: false, verified: !!state.me.verified };
    if (cache.feed.new) cache.feed.new = [post, ...cache.feed.new];
    const g = cache.grid.get(state.me.id);
    if (g) cache.grid.set(state.me.id, [post, ...g]);
    const st = cache.stats.get(state.me.id);
    if (st) st.posts += 1;
    persist();
    state.feedMode = 'new';
    if (state.tab === 'profile') renderMyProfile();
    else {
      if (state.tab !== 'feed') { $('.page[data-page="feed"]').dataset.loaded = '1'; selectTab('feed'); }
      loadFeed();
    }
  });
}

// ---------- комментарии: виденные — сразу из памяти, из сети — не чаще раза в минуту.
// Ответы — одним уровнем под комментарием (как в Instagram). Удалить может автор комментария,
// автор публикации и админ.
// на широком ПК (справа есть колонка рекомендаций) комментарии открываются в ней, а не окном по центру;
// на телефоне, в профиле и поверх открытых окон — шторка/окно, как раньше
const sideFree = () => {
  const box = $('#suggest');
  return !!box && box.offsetParent !== null && $('.page[data-page="feed"]').classList.contains('is-shown')
    && !sheets().length && !$('#user-view').classList.contains('is-open') && !$('#chat-view').classList.contains('is-open');
};
// карточка комментариев стоит от левого края колонки рекомендаций до правого края страницы
function placeSide() {
  const box = $('#suggest'), pg = $('.page[data-page="feed"]');
  box.style.setProperty('--side-left', box.getBoundingClientRect().left + 'px');
  box.style.setProperty('--side-right', (window.innerWidth - pg.getBoundingClientRect().right + (pg.offsetWidth - pg.clientWidth) + 16) + 'px');
}
window.addEventListener('resize', () => { if ($('#suggest').classList.contains('is-comments')) placeSide(); });
function closeSide() {
  const box = $('#suggest');
  if (!box.classList.contains('is-comments')) return false;
  box.classList.remove('is-comments');
  box.innerHTML = '';
  loadSuggest();
  return true;
}
$('#suggest').addEventListener('click', (e) => { if (e.target.closest('.side-comments [data-close]')) closeSide(); });
async function openPost(p) {
  const side = sideFree();
  const html = `
    ${sheetBar('Комментарии')}
    <div class="comments" id="comments">
      <div class="comment is-caption">${avatar(p, 32)}<div><b></b> <span class="c-text"></span><div class="muted">${timeAgo(p.created_at)}</div></div></div>
      <div id="comment-rows">${skeleton(1)}</div>
    </div>
    <div class="reply-bar" id="c-reply" hidden><span class="reply-main"><b></b></span><button type="button" class="reply-x" aria-label="Отменить ответ">${icon('close')}</button></div>
    <form class="composer" id="comment-form">
      ${avatar(state.me, 32)}
      <input id="comment-input" maxlength="1000" placeholder="Комментарий" autocomplete="off">
      <button type="submit" class="text-btn" id="comment-send" disabled>Опубликовать</button>
    </form>`;
  if (side) {
    const box = $('#suggest');
    placeSide();
    box.classList.add('is-comments');
    box.innerHTML = `<div class="side-comments">${html}</div>`;
  } else {
    closeSide();
    openSheet(html);
  }
  $('#comments .is-caption b').textContent = p.username;
  $('#comments .is-caption b').insertAdjacentHTML('beforeend', vbadge(p));
  $('#comments .is-caption .c-text').innerHTML = p.body ? postText(p.body)
    : `<span class="muted">${p.media_type === 'photo' ? 'Фото' : esc(p.media_name || 'HTML-страница')}</span>`;

  const rowsBox = $('#comment-rows');
  const input = $('#comment-input');
  const btn = $('#comment-send');
  const bar = $('#c-reply');
  let replyTo = null;
  const list = () => cache.comments.get(p.id) || [];
  const canDel = (c) => c.author_id === state.me.id || state.isAdmin || (state.social && p.author_id === state.me.id);
  const row = (c) => {
    const a = state.profiles.get(c.author_id) || {};
    const el = h(`
      <div class="comment ${c.parent_id ? 'is-reply' : ''}" data-cid="${c.id}">${avatar(a, c.parent_id ? 26 : 32)}
        <div class="c-main"><b data-user="${c.author_id}"></b> <span class="c-text"></span>
          <div class="muted c-meta"><span>${timeAgo(c.created_at)}</span>${state.social ? '<button type="button" class="c-act" data-c="reply">Ответить</button>' : ''}${canDel(c) ? '<button type="button" class="c-act" data-c="del">Удалить</button>' : ''}</div>
        </div>
      </div>`);
    el.querySelector('b').textContent = a.username || '';
    el.querySelector('b').insertAdjacentHTML('beforeend', vbadge(a));
    el.querySelector('.c-text').innerHTML = emojify(c.body);
    el._c = c;
    return el;
  };
  const render = (data, focusId) => {
    if (!rowsBox.isConnected) return;
    if (!data.length) { rowsBox.innerHTML = '<div class="comments-none muted">Комментариев пока нет. Начните переписку.</div>'; return; }
    rowsBox.innerHTML = '';
    const ids = new Set(data.map((c) => c.id));
    data.filter((c) => !c.parent_id || !ids.has(c.parent_id)).forEach((c) => {
      rowsBox.appendChild(row(c));
      data.filter((r) => r.parent_id === c.id).forEach((r) => rowsBox.appendChild(row(r)));
    });
    const el = focusId && rowsBox.querySelector(`[data-cid="${focusId}"]`);
    if (el) el.scrollIntoView({ block: 'nearest' }); else $('#comments').scrollTop = $('#comments').scrollHeight;
  };
  const cancelReply = () => {
    if (replyTo && input.value.startsWith(replyTo.tag)) input.value = input.value.slice(replyTo.tag.length);
    replyTo = null;
    bar.hidden = true;
    btn.disabled = !input.value.trim();
  };
  bar.querySelector('.reply-x').addEventListener('click', cancelReply);

  const delComment = async (c) => {
    const { error, count } = await sb.from('comments').delete({ count: 'exact' }).eq('id', c.id);
    if (error || !count) { toast('Не получилось удалить'); return; }
    const all = list();
    const gone = all.filter((x) => x.id === c.id || x.parent_id === c.id).length || 1;
    const left = all.filter((x) => x.id !== c.id && x.parent_id !== c.id);
    cache.comments.set(p.id, left);
    p.comments = Math.max(0, (p.comments || 0) - gone);
    $$(`.post[data-id="${p.id}"]`).forEach((x) => { x._post.comments = p.comments; renderCounts(x); });
    render(left);
    persist();
  };
  rowsBox.addEventListener('click', (e) => {
    const a = e.target.closest('.c-act');
    if (!a) return;
    const c = a.closest('.comment')._c;
    if (a.dataset.c === 'reply') {
      if (replyTo) cancelReply();
      const who = state.profiles.get(c.author_id)?.username || '';
      replyTo = { id: c.parent_id || c.id, tag: who ? '@' + who + ' ' : '' };
      bar.querySelector('b').textContent = 'Ответ @' + who;
      bar.hidden = false;
      input.value = replyTo.tag + input.value;
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
      btn.disabled = !input.value.trim();
      return;
    }
    const replies = list().filter((x) => x.parent_id === c.id).length;
    confirmBox({
      title: 'Удалить комментарий?', text: replies ? 'Ответы на него тоже удалятся.' : '', ok: 'Удалить', danger: true,
      onOk: () => delComment(c),
    });
  });

  input.addEventListener('input', () => { btn.disabled = !input.value.trim(); });
  $('#comment-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = input.value.trim();
    if (!body) return;
    btn.disabled = true;
    const ins = { post_id: p.id, author_id: state.me.id, body };
    if (replyTo) ins.parent_id = replyTo.id;
    const { data: c, error } = await sb.from('comments').insert(ins).select(CCOLS).single();
    if (error) { btn.disabled = false; toast(errText(error, 'Не отправилось')); return; }
    input.value = '';
    replyTo = null;
    bar.hidden = true;
    p.comments = (p.comments || 0) + 1;
    $$(`.post[data-id="${p.id}"]`).forEach((x) => { x._post.comments = p.comments; renderCounts(x); });
    // свой комментарий добавляем сами — без повторной загрузки всех комментариев
    const next = [...list(), c];
    cache.comments.set(p.id, next);
    render(next, c.id);
    persist();
  });

  const key = 'comments-' + p.id;
  const cached = cache.comments.get(p.id);
  if (cached) render(cached);
  if (cached && fresh(key, MIN)) return;
  const { data, error } = await sb.from('comments').select(CCOLS).eq('post_id', p.id).order('created_at').limit(300);
  if (error) { if (!cached) rowsBox.innerHTML = '<div class="comments-none muted">Не удалось загрузить комментарии</div>'; return; }
  await needProfiles((data || []).map((c) => c.author_id));
  stamp(key);
  if (cached && same(cached, data)) { persist(); return; }
  cache.comments.set(p.id, data || []);
  render(data || []);
  persist();
}

// =====================================================================
// шторка снизу (телефон) / окно по центру (ПК)
// =====================================================================
// Если шторка уже открыта, новая ложится сверху (как в iOS): нижняя чуть уменьшается
// и выглядывает краем сверху. Закрыли верхнюю — нижняя возвращается на место.
const sheets = () => $$('#sheet-wrap > .sheet:not(.is-leaving)');
function restack() {
  const list = sheets();
  list.forEach((s, i) => {
    const depth = list.length - 1 - i; // 0 — верхняя
    s.classList.toggle('is-behind', depth > 0);
    s.style.setProperty('--depth', depth);
    s.inert = depth > 0;
  });
}
function openSheet(html, extra = '') {
  const wrap = $('#sheet-wrap');
  const sheet = h(`<div class="sheet ${extra}" role="dialog"><span class="sheet-grip"></span><div class="sheet-body"></div></div>`);
  sheet.querySelector('.sheet-body').innerHTML = html;
  document.activeElement?.blur();
  wrap.hidden = false;
  wrap.appendChild(sheet);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    wrap.classList.add('is-open');
    sheet.classList.add('is-shown');
    restack();
  }));
}
function closeSheet() {
  const wrap = $('#sheet-wrap');
  const top = sheets().pop();
  if (!top) return;
  document.activeElement?.blur();
  top.classList.add('is-leaving');
  top.classList.remove('is-shown');
  setTimeout(() => top.parentNode && top.parentNode.removeChild(top), 500);
  restack();
  if (!sheets().length) {
    wrap.classList.remove('is-open');
    setTimeout(() => { if (!sheets().length) wrap.hidden = true; }, 500);
  }
}
function closeAllSheets() { while (sheets().length) closeSheet(); }
$('#sheet-wrap').addEventListener('click', (e) => {
  if (e.target.id === 'sheet-wrap' || e.target.closest('[data-close]')) closeSheet();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!$('#sheet-wrap').hidden) closeSheet();
  else if (closeSide()) return;
  else if ($('#chat-view').classList.contains('is-open')) closeChat();
  else if ($('#user-view').classList.contains('is-open')) backFromUser();
});

// =====================================================================
// профиль
// =====================================================================
async function profileStats(id) {
  const [posts, followers, following] = await Promise.all([
    sb.from('posts').select('id', { count: 'exact', head: true }).eq('author_id', id),
    sb.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', id),
    sb.from('follows').select('following_id', { count: 'exact', head: true }).eq('follower_id', id),
  ]);
  return { posts: posts.count || 0, followers: followers.count || 0, following: following.count || 0 };
}

function profileHeader(p, s, actions) {
  const st = (k, n, one, few, many) => s
    ? `<b class="st-${k}">${compact(n)}</b> <span class="st-${k}-l">${plural(n, one, few, many)}</span>`
    : `<b class="st-${k}"><i class="st-wait"></i></b> <span class="st-${k}-l">${many}</span>`;
  return `
    <header class="profile-head">
      <div class="profile-ava">${avatar(p, 150)}</div>
      <div class="profile-info">
        <div class="profile-row1"><h2>${esc(p.name || p.username)}${vbadge(p)}</h2><div class="profile-actions">${actions}</div></div>
        <ul class="stats">
          <li>${st('posts', s?.posts, 'публикация', 'публикации', 'публикаций')}</li>
          <li class="st-link" data-flist="followers" data-uid="${p.id}">${st('followers', s?.followers, 'подписчик', 'подписчика', 'подписчиков')}</li>
          <li class="st-link" data-flist="following" data-uid="${p.id}">${st('following', s?.following, 'подписка', 'подписки', 'подписок')}</li>
        </ul>
        <div class="profile-name">@${esc(p.username)}</div>
        ${p.bio ? `<p class="profile-bio">${emojify(p.bio)}</p>` : ''}
      </div>
    </header>
    <div class="profile-tabs"><button type="button" class="ptab is-active" data-ptab="posts">Публикации</button>${state.social ? '<button type="button" class="ptab" data-ptab="reposts">Репосты</button>' : ''}</div>`;
}

// счётчики в шапке профиля — обновляем на месте, без перерисовки
function setStats(root, s) {
  const put = (k, n, f) => {
    const el = root.querySelector(`.st-${k}`);
    if (!el) return;
    el.textContent = compact(n);
    root.querySelector(`.st-${k}-l`).textContent = f(n);
  };
  put('posts', s.posts, (n) => plural(n, 'публикация', 'публикации', 'публикаций'));
  put('followers', s.followers, (n) => plural(n, 'подписчик', 'подписчика', 'подписчиков'));
  put('following', s.following, (n) => plural(n, 'подписка', 'подписки', 'подписок'));
}

// публикации (или репосты) человека — теми же карточками, что и в ленте;
// виденные — сразу из памяти, из сети — раз в минуту
async function fillGrid(box, authorId, force = false, kind = 'posts') {
  const ck = kind === 'reposts' ? 'r:' + authorId : authorId;
  const key = 'grid-' + ck;
  box.dataset.kind = kind;
  const cached = cache.grid.get(ck);
  if (cached) renderGrid(box, authorId, cached, kind); else box.innerHTML = skeleton(1);
  if (cached && !force && fresh(key, MIN)) return;
  const { data, error } = await (kind === 'reposts'
    ? sb.rpc('user_reposts', { p_user: authorId, p_limit: 30 }).select(FCOLS)
    : sb.from('post_feed').select(FCOLS).eq('author_id', authorId).order('created_at', { ascending: false }).limit(30));
  if (box.dataset.kind !== kind) return; // пока грузили, переключили вкладку
  if (error) { if (!cached) box.innerHTML = empty('Не удалось загрузить', 'Проверьте соединение'); return; }
  stamp(key);
  const rows = data || [];
  if (cached && same(cached, rows)) { persist(); return; }
  cache.grid.set(ck, rows);
  if (box.isConnected) { renderGrid(box, authorId, rows, kind); if (!cached) appear(box); }
  persist();
}
function renderGrid(box, authorId, rows, kind = 'posts') {
  const me = authorId === state.me.id;
  if (!rows.length) {
    if (kind === 'reposts') {
      box.innerHTML = empty(me ? 'Здесь будут Ваши репосты' : 'Репостов пока нет', me ? 'Сделайте репост через «⋯» у публикации' : '');
      return;
    }
    box.innerHTML = me
      ? `<div class="empty-cta"><b>Поделитесь первой публикацией</b><span class="muted">Она появится в Вашем профиле</span><button type="button" class="btn is-accent rp" id="first-post">Создать публикацию</button></div>`
      : empty('Публикаций пока нет', '');
    box.querySelector('#first-post')?.addEventListener('click', openCompose);
    return;
  }
  box.innerHTML = '';
  rows.forEach((p) => box.appendChild(postCard(p)));
  if (kind === 'posts') {
    moreOnScroll(box, rows.length,
      (o) => sb.from('post_feed').select(FCOLS).eq('author_id', authorId).order('created_at', { ascending: false }).range(o, o + FEED_PAGE - 1),
      () => !box.isConnected || box.dataset.kind !== 'posts' || box.dataset.author !== String(authorId));
  }
}

// вкладки профиля и счётчики «подписчики / подписки»
document.addEventListener('click', (e) => {
  const t = e.target.closest('.ptab[data-ptab]');
  if (t) {
    if (t.classList.contains('is-active')) return;
    const tabs = t.parentElement;
    tabs.querySelectorAll('.ptab').forEach((x) => x.classList.toggle('is-active', x === t));
    const grid = tabs.nextElementSibling;
    if (grid?.dataset.author) fillGrid(grid, grid.dataset.author, false, t.dataset.ptab);
    return;
  }
  const s = e.target.closest('[data-flist]');
  if (s) openFollowList(s.dataset.uid, s.dataset.flist);
});

// кто подписан и на кого подписан — видно всем; из сети не чаще раза в минуту
const flistCache = new Map();
async function openFollowList(uid, kind) {
  const followers = kind === 'followers';
  openSheet(`${sheetBar(followers ? 'Подписчики' : 'Подписки')}<div class="sheet-scroll flist" id="flist">${skeleton(2)}</div>`);
  const box = $('#flist');
  const key = kind + ':' + uid;
  const draw = (ids) => {
    if (!box.isConnected) return;
    const people = ids.map((id) => state.profiles.get(id)).filter(Boolean);
    if (!people.length) { box.innerHTML = empty(followers ? 'Подписчиков пока нет' : 'Подписок пока нет', ''); return; }
    box.innerHTML = people.map((p) => {
      const on = state.following.has(p.id);
      return `
      <div class="person">
        <button type="button" class="person-link" data-user="${p.id}">${avatar(p, 44)}<span class="person-main"><b>${esc(p.username)}${vbadge(p)}</b><span class="muted">${esc(p.name || '')}</span></span></button>
        ${p.id === state.me.id ? '' : `<button type="button" class="text-btn follow-link ${on ? 'is-muted' : ''}" data-follow="${p.id}">${on ? 'Вы подписаны' : 'Подписаться'}</button>`}
      </div>`;
    }).join('');
  };
  const hit = flistCache.get(key);
  if (hit) draw(hit.ids);
  if (hit && Date.now() - hit.t < MIN) return;
  const col = followers ? 'follower_id' : 'following_id';
  const { data, error } = await sb.from('follows').select(col).eq(followers ? 'following_id' : 'follower_id', uid)
    .order('created_at', { ascending: false }).limit(300);
  if (error) { if (!hit && box.isConnected) box.innerHTML = empty('Не удалось загрузить', 'Проверьте соединение'); return; }
  const ids = (data || []).map((x) => x[col]);
  await needProfiles(ids);
  flistCache.set(key, { t: Date.now(), ids });
  draw(ids);
  if (!hit) appear(box);
}

async function refreshStats(id) {
  const s = await profileStats(id);
  cache.stats.set(id, s);
  stamp('stats-' + id);
  persist();
  return s;
}

async function renderMyProfile() {
  const root = $('#profile-root');
  const id = state.me.id;
  let stats = cache.stats.get(id);
  const first = !stats;
  if (first) {
    if (!root.children.length) root.innerHTML = skeleton(1);
    stats = await refreshStats(id);
  }
  root.innerHTML = profileHeader(state.me, stats, `
      <button type="button" class="btn rp" id="edit-profile">Редактировать профиль</button>
      <button type="button" class="btn btn-icon rp" id="open-settings" aria-label="Настройки">${icon('gear')}</button>`) +
    `<div class="feed-list profile-posts" id="my-grid" data-author="${id}"></div>`;
  $('#edit-profile').onclick = openEditProfile;
  $('#open-settings').onclick = openSettings;
  if (first) appear(root);
  const grid = fillGrid($('#my-grid'), id);
  if (!first && !fresh('stats-' + id, MIN)) refreshStats(id).then((s) => setStats(root, s));
  await grid;
}

function userMenu(p, anchor) { popMenu(anchor, userMenuItems(p)); }
// «⋯» в шапке переписки: профиль собеседника и то же, что в его профиле
function chatMenu(p, anchor) {
  popMenu(anchor, [{ label: 'Профиль', icon: 'profile', onClick: () => openUser(p.id, $('#chat-peer')) }, ...userMenuItems(p)], 'right', true);
}
function userMenuItems(p) {
  const blocked = state.blocked.has(p.id);
  return [
    { label: 'Поделиться профилем', icon: 'share', group: true, onClick: () => {
      const text = `${p.name || p.username} (@${p.username}) в связи`;
      if (navigator.share) navigator.share({ text }).catch(() => {});
      else { navigator.clipboard?.writeText('@' + p.username); toast('Юзернейм скопирован'); }
    } },
    blocked
      ? { label: 'Разблокировать', icon: 'block', onClick: () => setBlocked(p, false) }
      : { label: 'Заблокировать', icon: 'block', danger: true, onClick: () => confirmBox({
        title: `Заблокировать @${p.username}?`, text: 'Этот человек не сможет писать Вам сообщения. Подписки останутся как есть.',
        ok: 'Заблокировать', danger: true, onOk: () => setBlocked(p, true),
      }) },
  ];
}
async function setBlocked(p, on) {
  const { error } = on
    ? await sb.from('blocks').insert({ blocker_id: state.me.id, blocked_id: p.id })
    : await sb.from('blocks').delete().eq('blocker_id', state.me.id).eq('blocked_id', p.id);
  if (error && error.code !== '23505') { toast(errText(error, 'Не получилось')); return false; }
  on ? state.blocked.add(p.id) : state.blocked.delete(p.id);
  toast(on ? `@${p.username} заблокирован(а)` : `@${p.username} разблокирован(а)`);
  return true;
}
async function openBlocked() {
  openSheet(`${sheetBar('Заблокированные')}<div class="sheet-scroll flist" id="blist">${skeleton(1)}</div>`);
  const box = $('#blist');
  const { data, error } = await sb.from('blocks').select('blocked_id').order('created_at', { ascending: false });
  if (!box.isConnected) return;
  if (error) { box.innerHTML = empty('Не удалось загрузить', 'Проверьте соединение'); return; }
  const ids = (data || []).map((x) => x.blocked_id);
  state.blocked = new Set(ids);
  await needProfiles(ids);
  const draw = () => {
    const people = [...state.blocked].map((id) => state.profiles.get(id)).filter(Boolean);
    box.innerHTML = people.length
      ? people.map((p) => `
        <div class="person">
          <button type="button" class="person-link" data-user="${p.id}">${avatar(p, 44)}<span class="person-main"><b>${esc(p.username)}${vbadge(p)}</b><span class="muted">${esc(p.name || '')}</span></span></button>
          <button type="button" class="text-btn" data-unblock="${p.id}">Разблокировать</button>
        </div>`).join('')
      : empty('Никого нет', 'Заблокировать человека можно в его профиле через «⋯»');
  };
  draw();
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-unblock]');
    if (!b) return;
    b.disabled = true;
    if (await setBlocked(state.profiles.get(b.dataset.unblock), false)) draw(); else b.disabled = false;
  });
}

// ---------- открытие профиля как в Telegram: аватар (и имя из шапки переписки) «перелетает» на своё место ----------
// from — то, откуда открыли: капсула в шапке переписки, карточка в ленте, строка в списке
function openUser(id, from = null) { return loading(openUserView(id, from)); }
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// переход в профиль «как в Telegram»: всё движется разом и мягко тормозит
const FLY_MS = 360;
const FLY_EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
// остальное содержимое профиля съезжает на место вслед за аватаром (out — обратно, при «назад»)
function slideProfile(body, out = false) {
  if (reduceMotion()) return;
  ['.profile-actions', '.stats', '.profile-name', '.profile-bio', '.profile-tabs', '#user-grid'].forEach((sel, i) => {
    const el = body.querySelector(sel);
    if (!el) return;
    const frames = [{ opacity: 0, transform: 'translateY(-22px)' }, { opacity: 1, transform: 'none' }];
    el.animate(out ? frames.reverse() : frames, {
      duration: out ? 240 : FLY_MS, delay: out ? 0 : i * 14, easing: FLY_EASE, fill: out ? 'forwards' : 'backwards',
    }).finished.then((a) => { if (out) setTimeout(() => a.cancel(), 120); }).catch(() => {});
  });
}
// копия элемента to ставится на его место и прилетает туда из места from (с масштабом); оба на время полёта скрыты
function flyGhost(from, to, ms = FLY_MS) {
  const a = from?.getBoundingClientRect(), b = to?.getBoundingClientRect();
  if (!a?.height || !b?.height) return;
  const g = to.cloneNode(true);
  g.removeAttribute('id');
  g.classList.add('fly-ghost');
  // копия живёт вне своего места — переносим вид текста и размер аватара (--s) явно
  const cs = getComputedStyle(to);
  ['fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'color', 'fontFamily'].forEach((k) => { g.style[k] = cs[k]; });
  g.style.setProperty('--s', b.width + 'px');
  Object.assign(g.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' });
  document.body.appendChild(g);
  from.style.visibility = to.style.visibility = 'hidden';
  const s = a.height / b.height;
  g.animate([
    { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${s})` },
    { transform: 'none' },
  ], { duration: ms, easing: FLY_EASE }).finished.catch(() => {}).then(() => {
    g.remove();
    from.style.visibility = to.style.visibility = '';
  });
}
// пары «откуда → куда»: аватар и имя (из шапки переписки, публикации, списка людей или чатов)
let userFly = null;
function flyPairs(from, body) {
  if (!from || reduceMotion()) return null;
  const pairs = [];
  const srcAva = from.querySelector('.avatar') || from.closest('.post, .person, .chat-row, .flist-row, .comment')?.querySelector('.avatar');
  const dstAva = body.querySelector('.profile-ava .avatar');
  if (srcAva && dstAva) pairs.push([srcAva, dstAva]);
  const srcName = from.id === 'chat-peer' ? from.querySelector('.chat-title b')
    : from.closest('.post, .person, .chat-row, .flist-row')?.querySelector('.post-name, .person-main b, .chat-name');
  const dstName = body.querySelector('.profile-row1 h2');
  if (srcName && dstName) pairs.push([srcName, dstName]);
  return pairs.length ? pairs : null;
}
// видно ли место, куда возвращаться: не в закрытой шторке и на экране
const flyBackOk = (el) => el.isConnected && !el.closest('.sheet-wrap') && el.getBoundingClientRect().height > 0;

let userToken = 0;
async function openUserView(id, from = null) {
  closeAllSheets();
  if (id === state.me.id) { selectTab('profile'); return; }
  const view = $('#user-view');
  const body = $('#user-body');
  const token = ++userToken;
  const wasOpen = view.classList.contains('is-open');
  view.querySelector('.overlay-body').scrollTop = 0;
  view.classList.toggle('is-zoom', !!from && !reduceMotion() && !wasOpen);
  view.classList.add('is-open');
  view.inert = false;
  userFly = null;
  // профиль уже знаем — рисуем сразу (числа подтянутся следом), чтобы аватару было куда лететь
  let settled = null; // обещание «анимация закончилась»: пока летит, экран не перерисовываем
  const fly = () => {
    if (wasOpen || !view.classList.contains('is-zoom')) return;
    userFly = flyPairs(from, body);
    userFly?.forEach(([a, b]) => flyGhost(a, b));
    slideProfile(body);
    settled = new Promise((r) => setTimeout(r, FLY_MS + 80));
  };
  const fol = () => state.following.has(id);
  const followBtn = () => `<button type="button" class="btn rp ${fol() ? '' : 'is-accent'}" id="follow-btn">${fol() ? 'Вы подписаны' : 'Подписаться'}</button>`;
  const draw = (p) => {
    $('#user-title').innerHTML = esc(p.username) + vbadge(p);
    body.innerHTML = profileHeader(p, cache.stats.get(id), followBtn() + '<button type="button" class="btn rp" id="write-btn"><span class="only-desk">Отправить сообщение</span><span class="only-mobile">Написать</span></button>' +
      (state.social ? `<button type="button" class="btn btn-icon rp" id="user-more" aria-label="Ещё">${icon('more')}</button>` : '')) +
      `<div class="feed-list profile-posts" id="user-grid" data-author="${id}"></div>`;
    const bindFollow = () => {
      $('#follow-btn').onclick = async () => {
        const btn = $('#follow-btn');
        btn.disabled = true;
        const on = !fol();
        const { error } = on
          ? await sb.from('follows').insert({ follower_id: state.me.id, following_id: id })
          : await sb.from('follows').delete().eq('follower_id', state.me.id).eq('following_id', id);
        if (error) { btn.disabled = false; toast(errText(error, 'Не получилось')); return; }
        on ? state.following.add(id) : state.following.delete(id);
        bumpFollowing(on);
        const s = cache.stats.get(id);
        if (s) { s.followers += on ? 1 : -1; setStats(body, s); }
        persist();
        btn.outerHTML = followBtn();
        bindFollow();
      };
    };
    bindFollow();
    $('#write-btn').onclick = () => startChatWith(p);
    $('#user-more')?.addEventListener('click', (e) => userMenu(p, e.currentTarget));
    return fillGrid($('#user-grid'), id);
  };
  const fetchBoth = async () => {
    const [{ data: p }, s] = await Promise.all([sb.from('profiles').select(PCOLS).eq('id', id).maybeSingle(), refreshStats(id)]);
    stamp('user-' + id);
    return [p, s];
  };

  // уже знаем человека — показываем сразу; из сети — не чаще раза в минуту
  const known = state.profiles.get(id);
  if (known?.username) {
    const grid = draw(known);
    fly();
    if (cache.stats.has(id) && fresh('user-' + id, MIN)) { await grid; return; }
    const [p, s] = await fetchBoth();
    await settled;
    if (token !== userToken) return;
    if (p && !same(p, known)) { cacheProfiles([p]); persist(); await draw(p); return; }
    setStats(body, s);
    await grid;
    return;
  }
  body.innerHTML = skeleton(1);
  $('#user-title').textContent = known?.username || '';
  const [p] = await fetchBoth();
  if (token !== userToken) return;
  if (!p) { body.innerHTML = empty('Профиль не найден', ''); return; }
  cacheProfiles([p]);
  persist();
  const grid = draw(p);
  appear(body);
  await grid;
}
// back — закрываем кнопкой «назад»: аватар (и имя) улетают обратно туда, откуда открыли
function closeUser(back = false) {
  const view = $('#user-view');
  if (!view.classList.contains('is-open')) return;
  if (back && userFly && view.classList.contains('is-zoom') && userFly.every(([a, b]) => flyBackOk(a) && b.isConnected)) {
    userFly.forEach(([a, b]) => flyGhost(b, a, 300));
    slideProfile($('#user-body'), true);
  } else view.classList.remove('is-zoom');
  userFly = null;
  view.classList.remove('is-open');
  view.inert = true;
}
// назад из профиля: если пока смотрели профиль, лента устарела (например, подписались) — обновляем
function backFromUser() {
  closeUser(true);
  if (state.tab === 'feed' && !fresh('feed-' + state.feedMode, MIN)) loading(loadFeed());
}
$('#user-back').addEventListener('click', backFromUser);

// ---------- редактирование профиля ----------
function outlined(id, label, value, opts = '') {
  return `
    <div class="auth-outlined" id="${id}-box">
      <input id="${id}" class="auth-outlined-input" placeholder=" " value="${esc(value)}" autocomplete="off" spellcheck="false" ${opts}>
      <label for="${id}" class="auth-outlined-label">${label}</label>
    </div>`;
}
function openEditProfile() {
  openSheet(`
    <form class="edit-form" id="edit-form">
      ${sheetBar('Редактировать профиль', okBtn('edit-ok', 'Готово', 'done'))}
      <p class="auth-subtitle edit-sub" id="edit-sub">Имя и юзернейм видят все</p>
      ${outlined('edit-name', 'Имя', state.me.name || '', 'maxlength="48"')}
      ${outlined('edit-username', 'Юзернейм', state.me.username || '', 'maxlength="24" autocapitalize="none"')}
      ${outlined('edit-bio', 'О себе', state.me.bio || '', 'maxlength="160"')}
    </form>`);
  $('#edit-username').addEventListener('input', (e) => { e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''); });
  $('#edit-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const sub = $('#edit-sub');
    const name = $('#edit-name').value.trim();
    const username = $('#edit-username').value.trim();
    const bio = $('#edit-bio').value.trim();
    if (!name) return shakeBox($('#edit-name-box'), sub, 'Введите имя');
    if (!USERNAME_RE.test(username)) return shakeBox($('#edit-username-box'), sub, 'Юзернейм: 3–24 символа, латиница, цифры и _');
    const { data, error } = await sb.from('profiles').update({ name, username, bio }).eq('id', state.me.id).select(PCOLS).single();
    if (error) return shakeBox($('#edit-username-box'), sub, error.code === '23505' ? 'Этот юзернейм уже занят' : 'Не получилось сохранить');
    state.me = data; cacheProfiles([data]);
    renderSideMe();
    buildNav();
    closeSheet();
    // если под редактированием лежат настройки — в их шапке сразу новое имя
    const head = $('.kset-head');
    if (head) head.innerHTML = `${avatar(state.me, 96)}<b>${emojify(state.me.name)}${vbadge(state.me)}</b><span>${esc(state.email)} • @${esc(state.me.username)}</span>`;
    toast('Профиль сохранён');
    if (state.tab === 'profile') renderMyProfile();
  });
}

// =====================================================================
// поиск
// =====================================================================
const personRow = (p) => `
  <button type="button" class="person person-link" data-user="${p.id}">
    ${avatar(p, 44)}<span class="person-main"><b>${esc(p.username)}${vbadge(p)}</b><span class="muted">${esc(p.name || '')}</span></span>
  </button>`;

const searchInput = $('#people-search');
const searchBox = $('#people-results');
function setSearching(on) {
  searchBox.hidden = !on;
  $('#feed-main').hidden = on;
  $('#search-clear').hidden = !searchInput.value;
}
async function showSuggestedPeople() {
  const draw = (rows) => {
    if (searchInput.value.trim()) return;
    const people = others(rows);
    searchBox.innerHTML = people.length
      ? '<div class="list-title">Люди в связи</div>' + people.map(personRow).join('')
      : empty('Здесь пока только Вы', 'Позовите друзей в связь');
  };
  const before = cache.people;
  if (before) draw(before);
  if (before && fresh('people', 5 * MIN)) return;
  const rows = await getPeople();
  if (!before || !same(rows, before)) draw(rows);
}
// одинаковые запросы в поиске за 2 минуты — из памяти
const searchCache = new Map();
let searchTimer = null;
const cleanQ = (v) => v.trim().replace(/^@/, '').replace(/[%_,()*]/g, '');
// фокус в пустом поле — показываем людей; ушли из пустого поля — снова лента
searchInput.addEventListener('focus', () => { if (!searchInput.value.trim()) { setSearching(true); showSuggestedPeople(); } });
searchInput.addEventListener('blur', () => { setTimeout(() => { if (!searchInput.value.trim()) setSearching(false); }, 150); });
searchInput.addEventListener('keydown', (e) => { if (e.key === 'Escape') { clearSearch(); searchInput.blur(); } });
function clearSearch() { searchInput.value = ''; setSearching(false); }
$('#search-clear').addEventListener('click', clearSearch);
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer);
  setSearching(true);
  const q = cleanQ(searchInput.value);
  if (!q) { showSuggestedPeople(); return; }
  const show = (rows) => {
    const people = others(rows);
    searchBox.innerHTML = people.length ? people.map(personRow).join('') : empty('Ничего не найдено', 'Проверьте юзернейм');
  };
  const hit = searchCache.get(q);
  if (hit && Date.now() - hit.t < 2 * MIN) { show(hit.rows); return; }
  searchTimer = setTimeout(async () => {
    const { data, error } = await sb.from('profiles').select(PCOLS).or(`username.ilike.%${q}%,name.ilike.%${q}%`).not('username', 'is', null).limit(30);
    if (cleanQ(searchInput.value) !== q) return;
    if (error) { searchBox.innerHTML = empty('Не удалось найти', 'Проверьте соединение'); return; }
    cacheProfiles(data);
    searchCache.set(q, { t: Date.now(), rows: data || [] });
    show(data || []);
  }, 350);
});

// =====================================================================
// настройки
// =====================================================================
const setRow = (id, ic, color, label, right = '', cls = '') => `
  <button type="button" class="kset-row rp ${cls}" ${id ? `id="${id}"` : ''}>
    <span class="sq" style="background:${color}">${icon(ic)}</span>
    <span class="kset-label">${label}</span>
    ${right}<span class="chev">${icon('chevron')}</span>
  </button>`;

// ---------- что нового (список изменений текущей версии) ----------
const SHEETS_IC = '<svg viewBox="0 0 30 30" fill="currentColor" aria-hidden="true"><path d="M8.5 6.2h13a2.3 2.3 0 0 1 2.3 2.3v.4H6.2v-.4a2.3 2.3 0 0 1 2.3-2.3Z" opacity=".55"/><rect x="4.4" y="10.4" width="21.2" height="13.4" rx="3.6"/></svg>';
// новые версии — сверху
const LOAD_IC = '<svg viewBox="0 0 30 30" fill="currentColor" aria-hidden="true"><rect x="5" y="8" width="20" height="3" rx="1.5"/><rect x="5" y="14" width="20" height="10" rx="3" opacity=".55"/></svg>';
const LOCK_IC = '<svg viewBox="0 0 30 30" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M15 4.5a6 6 0 0 0-6 6V13h-.6A2.4 2.4 0 0 0 6 15.4v8.2A2.4 2.4 0 0 0 8.4 26h13.2a2.4 2.4 0 0 0 2.4-2.4v-8.2a2.4 2.4 0 0 0-2.4-2.4H21v-2.5a6 6 0 0 0-6-6Zm-3.6 6a3.6 3.6 0 0 1 7.2 0V13h-7.2v-2.5Z"/></svg>';
const RELEASES = [
  { version: '1.2.7 beta', items: [
    { ic: icon('palette'), big: true, color: '#5856D6', title: 'Новый интерфейс',
      text: 'Переработаны переписка, публикации, комментарии и переходы.' },
    { ic: icon('feed'), color: '#34C759', title: 'Лента и память',
      text: 'Публикации подгружаются при прокрутке, а шрифты, эмодзи и фото дольше хранятся на устройстве.' },
  ] },
  { version: '1.2.6 beta', items: [
    { ic: icon('file'), color: '#0088FF', title: 'Игры в HTML-страницах',
      text: 'Страницы с внешними библиотеками теперь открываются.' },
  ] },
  { version: '1.2.5 beta', items: [
    { ic: icon('palette'), big: true, color: '#5856D6', title: 'Тёмная тема',
      text: 'Включается в «Настройки → Оформление».' },
  ] },
  { version: '1.2.4 beta', items: [
    { ic: icon('heartFill'), color: '#FF3B30', title: 'Эмодзи связи',
      text: 'Свои эмодзи в публикациях.' },
    { ic: icon('palette'), big: true, color: '#AF52DE', title: 'Новые иконки',
      text: 'Все значки перерисованы.' },
    { ic: icon('chats'), color: '#0088FF', title: 'Интерфейс',
      text: 'Новая шапка переписки, плавные переходы и меню.' },
    { ic: icon('file'), color: '#FF9500', title: 'Исправления',
      text: 'HTML-страницы снова загружаются.' },
  ] },
  { version: '1.2.3 beta', items: [
    { ic: icon('feed'), color: '#34C759', title: 'Быстрый запуск',
      text: 'После обновления страницы связь открывается сразу, без входа.' },
  ] },
  { version: '1.2.2 beta', items: [
    { ic: icon('file'), color: '#0088FF', title: 'HTML-страницы побольше',
      text: 'До 5 МБ, а с галочкой — до 25 МБ.' },
  ] },
  { version: '1.2.1 beta', items: [
    { ic: icon('image'), color: '#34C759', title: 'Фото в публикациях',
      text: 'Фото сжимается прямо на устройстве.' },
    { ic: icon('file'), color: '#0088FF', title: 'HTML-страницы',
      text: 'К публикации можно прикрепить HTML-файл.' },
  ] },
  { version: '1.2.0 beta', items: [
    { ic: icon('repost'), color: '#34C759', title: 'Репосты',
      text: 'Через «⋯»; вкладка «Репосты» в профиле.' },
    { ic: icon('reply'), color: '#0088FF', title: 'Ответы, пересылка и удаление',
      text: 'Для сообщений и комментариев.' },
    { ic: icon('editFill'), color: '#FF9500', title: 'Подписчики и подписки',
      text: 'Списки открываются по счётчику в профиле.' },
    { ic: icon('blockFill'), color: '#FF383C', title: 'Блокировка',
      text: 'Через «⋯» в профиле человека.' },
    { ic: icon('done'), color: '#0088FF', title: 'Подтверждённые аккаунты',
      text: 'Синяя галочка рядом с именем.' },
    { ic: LOAD_IC, color: '#5856D6', title: 'Быстрее',
      text: 'То, что уже открывали, показывается сразу.' },
  ] },
  { version: '1.1.2 beta', items: [
    { ic: LOCK_IC, color: '#5856D6', title: 'Безопасность',
      text: 'Закрыты уязвимости, добавлена защита от спама.' },
  ] },
  { version: '1.1.1 beta', items: [
    { ic: icon('heartFill'), color: '#FF3B30', title: 'Лайки',
      text: 'Кнопка больше не пропадает после нажатия.' },
    { ic: icon('palette'), big: true, color: '#AF52DE', title: 'Иконки',
      text: 'Исправлено выравнивание.' },
    { ic: LOAD_IC, color: '#0088FF', title: 'Переходы',
      text: 'Вверху экрана видна полоска загрузки.' },
  ] },
  { version: '1.1.0 beta', items: [
    { ic: icon('palette'), big: true, color: '#AF52DE', title: 'Новые иконки',
      text: 'Единый стиль по всему приложению.' },
    { ic: SHEETS_IC, color: '#FF9500', title: 'Новые шторки',
      text: 'Окна открываются друг поверх друга.' },
    { ic: icon('chatsFill'), color: '#0088FF', title: 'Интерфейс',
      text: 'Новый вид чатов и переписки.' },
    { ic: icon('done'), color: '#34C759', title: 'Исправления',
      text: 'Исправлены ошибки.' },
  ] },
  { version: '1.0.0 beta', items: [
    { ic: icon('feedFill'), color: '#0088FF', title: 'Лента',
      text: 'Публикации, лайки и комментарии.' },
    { ic: icon('editFill'), color: '#FF9500', title: 'Профиль и подписки',
      text: 'Юзернейм, описание, подписки и поиск людей.' },
    { ic: icon('chatsFill'), color: '#34C759', title: 'Личные сообщения',
      text: 'Новые сообщения приходят сразу.' },
    { ic: icon('mailFill'), color: '#5856D6', title: 'Вход по почте',
      text: 'Без пароля: по коду из письма.' },
    { ic: icon('palette'), big: true, color: '#FF2D55', title: 'Цвет оформления',
      text: 'Двенадцать цветов на выбор.' },
  ] },
];

function openWhatsNew() {
  openSheet(`
    ${sheetBar('Что нового')}
    <div class="sheet-scroll wn">
      <div class="wn-head">
        <b>Что нового в связи</b>
        <span>Версия ${VERSION.replace(/^v/, '')}</span>
      </div>
      ${RELEASES.map((r) => `
        <div class="kset-title">Версия ${r.version}</div>
        <div class="kset-group wn-list">
          ${r.items.map((c) => `
            <div class="wn-item">
              <span class="wn-ic ${c.big ? 'is-big' : ''}" style="background:${c.color}">${c.ic}</span>
              <div class="wn-text"><b>${c.title}</b><p>${c.text}</p></div>
            </div>`).join('')}
        </div>`).join('')}
    </div>`, 'is-grouped');
}

// =====================================================================
// админ-панель — только для админов. Права проверяет база (функции admin_* и правила RLS),
// так что даже если открыть её в обход сайта, без прав она ничего не покажет и не изменит.
// =====================================================================
const admErr = (error, fallback) => (error?.code === 'PT403' ? 'Нет доступа' : fallback);
const admUserRow = (p) => `
  <div class="kset-row is-static adm-user" data-adm="${p.id}">
    ${avatar(p, 36)}
    <span class="person-main"><b>${emojify(p.name || p.username)}${vbadge(p)}</b><span class="muted">@${esc(p.username)}</span></span>
    <button type="button" class="text-btn adm-toggle ${p.verified ? 'is-muted' : ''}">${p.verified ? 'Снять галочку' : 'Выдать галочку'}</button>
  </div>`;

function openAdmin() {
  openSheet(`
    ${sheetBar('Админ-панель')}
    <div class="sheet-scroll kset adm">
      <div class="kset-title">Статистика</div>
      <div class="kset-group" id="adm-stats"><div class="skeleton"><span></span><span></span><span></span></div></div>
      <div class="kset-title">Галочки</div>
      <div class="kset-group">
        <label class="search feed-search adm-search">
          <span class="search-ic">${icon('search')}</span>
          <input id="adm-q" type="search" placeholder="Найти человека" autocomplete="off" spellcheck="false" autocapitalize="none">
        </label>
        <div id="adm-users"></div>
      </div>
      <p class="kset-foot">Галочку видят все — рядом с именем. Чужую публикацию можно удалить через «⋯» у публикации.</p>
    </div>`, 'is-grouped');
  loadAdminStats();
  loadAdminUsers('');
  const q = $('#adm-q');
  let t = null;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => loadAdminUsers(q.value), 250); });
  $('#adm-users').addEventListener('click', async (e) => {
    const btn = e.target.closest('.adm-toggle');
    if (!btn) return;
    const row = btn.closest('[data-adm]');
    const id = row.dataset.adm;
    const p = state.profiles.get(id) || {};
    const on = !p.verified;
    btn.disabled = true;
    const { error } = await sb.rpc('admin_set_verified', { p_user: id, p_on: on });
    if (error) { btn.disabled = false; toast(admErr(error, 'Не получилось')); return; }
    const np = { ...p, verified: on };
    cacheProfiles([np]);
    row.outerHTML = admUserRow(np);
    if (id === state.me.id) {
      state.me = { ...state.me, verified: on };
      renderSideMe();
      const head = $('.kset-head b');
      if (head) head.innerHTML = emojify(state.me.name) + vbadge(state.me);
    }
    toast(on ? 'Галочка выдана' : 'Галочка снята');
    loadAdminStats();
  });
}

async function loadAdminStats() {
  const { data: s, error } = await sb.rpc('admin_stats');
  const box = $('#adm-stats');
  if (!box) return;
  if (error || !s) { box.innerHTML = `<div class="adm-note">${esc(admErr(error, 'Не удалось загрузить статистику'))}</div>`; return; }
  const n = (x) => Number(x || 0).toLocaleString('ru-RU');
  const row = (label, x, today) => `
    <div class="kset-row is-static"><span class="kset-label">${label}</span>
      <span class="kset-value">${today ? `<span class="adm-today">+${n(today)} за сутки</span>` : ''}${n(x)}</span></div>`;
  const fresh = !box.querySelector('.kset-row');
  box.innerHTML = row('Пользователи', s.users, s.users_today) + row('Публикации', s.posts, s.posts_today) +
    row('Комментарии', s.comments) + row('Лайки', s.likes) + row('Чаты', s.chats) +
    row('Сообщения', s.messages, s.messages_today) + row('С галочкой', s.verified) +
    (s.media_files === undefined ? '' : row('Фото и страницы', s.media_files) +
      `<div class="kset-row is-static"><span class="kset-label">Место под файлы</span><span class="kset-value">${fmtSize(Number(s.media_bytes || 0))} из 1 ГБ</span></div>`);
  if (fresh) appear(box);
}

let admToken = 0;
async function loadAdminUsers(raw) {
  const box = $('#adm-users');
  if (!box) return;
  const token = ++admToken;
  const q = cleanQ(raw || '');
  let req = sb.from('profiles').select(PCOLS).not('username', 'is', null);
  req = q ? req.or(`username.ilike.%${q}%,name.ilike.%${q}%`).limit(30) : req.eq('verified', true).order('created_at').limit(100);
  const { data, error } = await req;
  if (token !== admToken || !$('#adm-users')) return;
  if (error) { box.innerHTML = '<div class="adm-note">Не удалось загрузить. Проверьте, что в Supabase выполнен файл 004_admin.sql.</div>'; return; }
  cacheProfiles(data);
  box.innerHTML = data.length
    ? data.map(admUserRow).join('')
    : `<div class="adm-note">${q ? 'Никого не нашли' : 'Галочки пока ни у кого нет. Найдите человека через поиск.'}</div>`;
}

function openSettings() {
  const cur = (localStorage.getItem('svyaz-accent') || '#0088FF').toUpperCase();
  openSheet(`
    ${sheetBar('Настройки')}
    <div class="sheet-scroll kset">
      <div class="kset-head">
        ${avatar(state.me, 96)}
        <b>${emojify(state.me.name)}${vbadge(state.me)}</b>
        <span>${esc(state.email)} • @${esc(state.me.username)}</span>
      </div>
      <div class="kset-group">
        ${setRow('set-edit', 'editFill', '#FF8D28', 'Изменить профиль')}
        ${setRow('set-share', 'shareFill', '#34C759', 'Поделиться профилем')}
      </div>
      ${state.isAdmin ? `<div class="kset-group">${setRow('set-admin', 'shieldFill', '#5856D6', 'Админ-панель')}</div>` : ''}
      <div class="kset-title">Оформление</div>
      <div class="kset-group">
        <div class="seg" id="theme-seg" role="radiogroup" aria-label="Тема">
          ${[['auto', 'Авто'], ['light', 'Светлая'], ['dark', 'Тёмная']].map(([v, n]) => `<button type="button" role="radio" data-theme-pref="${v}" class="${themePref() === v ? 'is-on' : ''}" aria-checked="${themePref() === v}">${n}</button>`).join('')}
        </div>
        <div class="kset-row is-static">
          <span class="sq" style="background:var(--blue)">${icon('palette')}</span>
          <span class="kset-label">Цвет оформления</span>
          <span class="kset-value" id="accent-name">${(ACCENTS.find(([, c]) => c === cur) || ACCENTS[0])[0]}</span>
        </div>
        <div class="accents" id="accents">
          ${ACCENTS.map(([n, c]) => `<button type="button" class="accent-dot ${c === cur ? 'is-on' : ''}" data-accent="${c}" style="--c:${c}" aria-label="${n}"></button>`).join('')}
        </div>
      </div>
      <div class="kset-title">Аккаунт</div>
      <div class="kset-group">
        <div class="kset-row is-static"><span class="sq" style="background:#0088FF">${icon('mailFill')}</span><span class="kset-label">Почта</span><span class="kset-value">${esc(state.email)}</span></div>
        ${state.social ? setRow('set-blocked', 'blockFill', '#FF383C', 'Заблокированные') : ''}
        ${setRow('set-about', 'infoFill', '#8E8E93', 'Что нового', `<span class="kset-value">${VERSION}</span>`)}
      </div>
      <div class="kset-group">
        <button type="button" class="kset-row is-danger rp" id="set-logout"><span class="sq" style="background:#FF383C">${icon('logoutFill')}</span><span class="kset-label">Выйти</span></button>
      </div>
      <p class="kset-foot">связь ${VERSION}</p>
    </div>`, 'is-grouped');
  $('#set-edit').onclick = openEditProfile;
  $('#set-share').onclick = () => {
    const text = `${state.me.name} (@${state.me.username}) в связи`;
    if (navigator.share) navigator.share({ text }).catch(() => {});
    else { navigator.clipboard?.writeText(`@${state.me.username}`); toast('Юзернейм скопирован'); }
  };
  $('#set-about').onclick = openWhatsNew;
  $('#set-admin')?.addEventListener('click', openAdmin);
  $('#set-blocked')?.addEventListener('click', openBlocked);
  $('#theme-seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-theme-pref]');
    if (!b) return;
    setTheme(b.dataset.themePref);
    $$('#theme-seg button').forEach((x) => { x.classList.toggle('is-on', x === b); x.setAttribute('aria-checked', String(x === b)); });
  });
  $('#accents').addEventListener('click', (e) => {
    const b = e.target.closest('[data-accent]');
    if (!b) return;
    const c = b.dataset.accent;
    localStorage.setItem('svyaz-accent', c);
    applyAccent(c);
    $$('#accents .accent-dot').forEach((d) => d.classList.toggle('is-on', d === b));
    $('#accent-name').textContent = b.getAttribute('aria-label');
  });
  $('#set-logout').onclick = () => confirmBox({
    title: 'Выйти из аккаунта?', text: state.email, ok: 'Выйти', danger: true,
    onOk: async () => { persistOff = true; clearTimeout(persistTimer); clearCache(); await sb.auth.signOut(); location.reload(); },
  });
}

// =====================================================================
// сообщения
// =====================================================================
// время в списке чатов — как в Telegram: сегодня «9:41», на неделе «пн», раньше «03.12.25»
const chatTime = (iso) => {
  const d = new Date(iso), now = new Date();
  if (d.toDateString() === now.toDateString()) return clock(iso);
  const days = (new Date(now.toDateString()) - new Date(d.toDateString())) / 864e5;
  if (days < 7) return d.toLocaleDateString('ru-RU', { weekday: 'short' });
  return d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit' });
};
// плашка с днём в переписке: «Сегодня», «Вчера», «3 декабря»
const dayLabel = (iso) => {
  const d = new Date(iso), now = new Date();
  const days = Math.round((new Date(now.toDateString()) - new Date(d.toDateString())) / 864e5);
  if (days === 0) return 'Сегодня';
  if (days === 1) return 'Вчера';
  return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', ...(d.getFullYear() !== now.getFullYear() && { year: 'numeric' }) });
};
const tick = (read) => `<span class="tick ${read ? 'is-read' : ''}">${icon(read ? 'checks' : 'check')}</span>`;

// Список чатов из сети — один раз (и потом не чаще раза в 10 минут). Всё остальное время
// он обновляется сам: по событиям realtime и по своим отправленным сообщениям.
async function loadChats(force = false) {
  const list = $('#chat-list');
  if (state.chats && !list.querySelector('.chat-row, .empty')) renderChatList();
  if (!force && state.chats && fresh('chats', 10 * MIN)) return;
  if (!state.chats) list.innerHTML = skeleton(2);
  const { data: chats, error } = await sb.rpc('my_chats');
  if (error) { if (!state.chats) list.innerHTML = empty('Не удалось загрузить', 'Проверьте соединение'); return; }
  stamp('chats');
  await needProfiles(chats.map((c) => c.other_id));
  const first = !state.chats;
  if (!first && same(state.chats, chats)) { persist(); return; } // ничего не изменилось — список не трогаем
  state.chats = chats;
  renderChatList();
  updateChatsDot();
  if (first) appear(list);
  persist();
}
function updateChatsDot() {
  const unread = (state.chats || []).some((c) => c.unread > 0 && c.id !== state.openChatId);
  $$('[data-nav="chats"]').forEach((x) => x.classList.toggle('has-dot', unread));
}
// пришло или ушло сообщение — строку чата правим сами, без запроса к базе
function touchChat(chatId, m, peer) {
  if (!state.chats) return false;
  let c = state.chats.find((x) => x.id === chatId);
  if (!c) {
    if (!peer) return false;
    c = { id: chatId, other_id: peer.id, unread: 0, other_read_at: null };
    state.chats.unshift(c);
  }
  c.last_body = m.body; c.last_sender = m.sender_id; c.last_at = m.created_at;
  if (m.sender_id !== state.me.id && state.openChatId !== chatId) c.unread = (c.unread || 0) + 1;
  state.chats.sort((a, b) => new Date(b.last_at || 0) - new Date(a.last_at || 0));
  renderChatList();
  updateChatsDot();
  persist();
  return true;
}

function renderChatList() {
  const list = $('#chat-list');
  const chats = state.chats || [];
  if (!chats.length) { list.innerHTML = empty('Сообщений пока нет', 'Найдите человека в поиске и напишите ему'); return; }
  const q = $('#chat-search').value.trim().toLowerCase();
  const shown = chats.filter((c) => {
    if (!q) return true;
    const p = state.profiles.get(c.other_id) || {};
    return (p.name || '').toLowerCase().includes(q) || (p.username || '').toLowerCase().includes(q);
  });
  if (!shown.length) { list.innerHTML = empty('Ничего не найдено', 'Попробуйте другое имя'); return; }
  list.innerHTML = '';
  shown.forEach((c) => {
    const p = state.profiles.get(c.other_id) || {};
    const mine = c.last_sender === state.me.id;
    const unread = c.id === state.openChatId ? 0 : c.unread;
    const row = h(`
      <button type="button" class="chat-row rp ${state.openChatId === c.id ? 'is-active' : ''}" data-chat="${c.id}">
        ${avatar(p, 60)}
        <span class="chat-main">
          <span class="chat-line">
            <span class="chat-who"><b class="chat-name"></b>${vbadge(p)}</span>
            <span class="chat-time">${mine && c.last_body != null ? tick(c.other_read_at && c.other_read_at >= c.last_at) : ''}${c.last_at ? chatTime(c.last_at) : ''}</span>
          </span>
          <span class="chat-line">
            <span class="chat-last"></span>
            ${unread ? `<span class="chat-badge">${unread > 99 ? '99+' : unread}</span>` : ''}
          </span>
        </span>
      </button>`);
    row.querySelector('.chat-name').innerHTML = emojify(p.name || p.username || 'Без имени');
    row.querySelector('.chat-last').innerHTML = c.last_body != null ? emojify(c.last_body) : '<span class="muted">Нет сообщений</span>';
    row.onclick = () => openChat(c.id, p);
    list.appendChild(row);
  });
}
$('#chat-search-ic').innerHTML = icon('search');
$('#chat-search').addEventListener('input', renderChatList);
$('#chat-search').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.target.value = ''; renderChatList(); e.target.blur(); } });

async function startChatWith(p) {
  const { data: id, error } = await sb.rpc('open_chat', { p_other: p.id });
  if (error) { toast(errText(error, 'Не получилось открыть чат')); return; }
  closeUser();
  if (state.tab !== 'chats') selectTab('chats');
  openChat(id, p);
}

// отметить переписку прочитанной (галочки ✓✓ у собеседника, счётчик в списке).
// Запрос — только если правда появилось что-то непрочитанное, и не чаще раза в 1,5 с.
const readSent = new Map();
const readTimers = new Map();
function markRead(chatId, lastAt) {
  const c = (state.chats || []).find((x) => x.id === chatId);
  if (c && c.unread) { c.unread = 0; persist(); }
  updateChatsDot();
  if (!lastAt || (readSent.get(chatId) || '') >= lastAt) return;
  readSent.set(chatId, lastAt);
  clearTimeout(readTimers.get(chatId));
  readTimers.set(chatId, setTimeout(() => {
    const now = new Date().toISOString();
    sb.from('chat_reads').upsert({ chat_id: chatId, user_id: state.me.id, read_at: lastAt > now ? lastAt : now }).then(() => {});
  }, 1500));
}

function openChat(chatId, p) { return loading(openChatView(chatId, p)); }
async function openChatView(chatId, p) {
  state.openChatId = chatId;
  state.openPeer = p;
  cancelReply();
  const row = (state.chats || []).find((x) => x.id === chatId);
  state.otherReadAt = row?.other_read_at || null;
  $$('#chat-list .chat-row').forEach((r) => {
    const on = +r.dataset.chat === chatId;
    r.classList.toggle('is-active', on);
    if (on) r.querySelector('.chat-badge')?.remove();
  });
  const view = $('#chat-view');
  $('#chat-title b').innerHTML = emojify(p.name || p.username || 'Без имени') + vbadge(p);
  $('#chat-title .muted').textContent = p.username ? '@' + p.username : '';
  $('#chat-ava').innerHTML = avatar(p, 38);
  $('#chat-peer').onclick = () => p.id && openUser(p.id, $('#chat-peer'));
  $('#chat-more').onclick = (e) => p.id && chatMenu(p, e.currentTarget);
  const box = $('#messages');
  box.innerHTML = '';
  // переписку, которую уже открывали, показываем сразу — как Telegram. Рисуем её ДО начала перехода:
  // тяжёлая работа посреди движения на старом телефоне даёт рывки
  const cached = cache.msgs.get(chatId);
  if (cached) { renderMessages(box, cached.list, p); box.scrollTop = box.scrollHeight; }
  void view.offsetWidth;
  view.classList.add('is-open');
  view.inert = false;
  document.body.classList.add('chat-open');
  setTimeout(() => $('#msg-input').focus({ preventScroll: true }), 400);
  await syncChat(chatId, p);
}

// из сети — только то, чего у нас ещё нет: сообщения новее того места, докуда переписка сверена с базой
// (пришедшее по realtime сверкой не считается — так пропущенное, пока сайт был закрыт, не теряется)
const DELTA = 300;
async function syncChat(chatId, p) {
  const box = $('#messages');
  let cached = cache.msgs.get(chatId);
  if (cached && cached.syncedTo == null) cached = null; // старая запись без отметки — загружаем заново
  let q = sb.from('messages').select(MCOLS).eq('chat_id', chatId);
  q = cached ? q.gt('id', cached.syncedTo).order('created_at').limit(DELTA) : q.order('created_at', { ascending: false }).limit(PAGE);
  const { data, error } = await q;
  if (state.openChatId !== chatId) return;
  if (error) { if (!cached) box.innerHTML = empty('Не удалось загрузить', 'Проверьте соединение'); return; }
  const rows = data || [];
  const maxId = (list) => list.reduce((m, x) => Math.max(m, x.id || 0), 0);
  let entry = cached;
  let otherNew = false;
  if (cached && rows.length >= DELTA) {
    // пропущено слишком много — проще взять последние сообщения заново
    cache.msgs.delete(chatId);
    return syncChat(chatId, p);
  }
  if (cached) {
    const known = new Set(cached.list.map((x) => x.id));
    const add = rows.filter((m) => !known.has(m.id));
    otherNew = add.some((m) => m.sender_id !== state.me.id);
    if (add.length) {
      const top = maxId(cached.list);
      cached.list.push(...add);
      cached.list.sort((a, b) => a.id - b.id);
      if (add.every((m) => m.id > top)) add.sort((a, b) => a.id - b.id).forEach((m) => addMessage(m));
      else { box.innerHTML = ''; renderMessages(box, cached.list, p); } // дыра посередине — перерисовываем по порядку
      box.scrollTop = box.scrollHeight;
    }
    cached.syncedTo = Math.max(cached.syncedTo, maxId(rows));
  } else {
    const list = rows.reverse();
    entry = { list, complete: list.length < PAGE, syncedTo: maxId(list) };
    cache.msgs.set(chatId, entry);
    box.innerHTML = '';
    renderMessages(box, list, p);
    box.scrollTop = box.scrollHeight;
  }
  updateTicks();
  // строка в списке чатов — по самому свежему сообщению (например, отправленному с другого устройства)
  const newest = entry.list[entry.list.length - 1];
  const row = (state.chats || []).find((x) => x.id === chatId);
  if (newest && row && new Date(newest.created_at) > new Date(row.last_at || 0)) {
    row.last_body = newest.body; row.last_sender = newest.sender_id; row.last_at = newest.created_at;
    renderChatList();
  }
  // «прочитано» отправляем, только если правда было непрочитанное
  const lastOther = [...entry.list].reverse().find((m) => m.sender_id !== state.me.id);
  const needRead = !row || row.unread > 0 || otherNew;
  if (lastOther && !needRead && !readSent.has(chatId)) readSent.set(chatId, lastOther.created_at);
  markRead(chatId, lastOther?.created_at || null);
  persist();
}

// прокрутили к началу — подгружаем более старые сообщения порцией
let loadingOlder = false;
async function loadOlder() {
  const chatId = state.openChatId;
  const entry = chatId && cache.msgs.get(chatId);
  if (!entry || entry.complete || loadingOlder || !entry.list.length) return;
  loadingOlder = true;
  const { data, error } = await sb.from('messages').select(MCOLS).eq('chat_id', chatId).lt('id', entry.list[0].id)
    .order('created_at', { ascending: false }).limit(PAGE);
  loadingOlder = false;
  if (error || state.openChatId !== chatId) return;
  const older = (data || []).reverse();
  if (older.length < PAGE) entry.complete = true;
  if (!older.length) return;
  entry.list = older.concat(entry.list);
  const box = $('#messages');
  const fromBottom = box.scrollHeight - box.scrollTop;
  box.innerHTML = '';
  renderMessages(box, entry.list, state.openPeer);
  box.scrollTop = box.scrollHeight - fromBottom;
  persist();
}
$('#messages').addEventListener('scroll', (e) => { if (e.target.scrollTop < 120) loadOlder(); }, { passive: true });

function renderMessages(box, list, p) {
  if (!list.length) {
    box.innerHTML = `<div class="chat-hello">${avatar(p, 96)}<b></b><span class="muted">Напишите первое сообщение</span></div>`;
    box.querySelector('.chat-hello b').append(p.name || p.username || '');
    return;
  }
  list.forEach((m) => addMessage(m));
}
const rememberMsg = (chatId, m) => {
  const c = cache.msgs.get(chatId);
  if (c && m?.id && !c.list.some((x) => x.id === m.id)) { c.list.push(m); persist(); }
};

// одно сообщение: текст + время с галочками внутри пузыря, как в Telegram;
// fresh — только что пришло или отправлено: выезжает с анимацией
function addMessage(m, fresh = false) {
  const box = $('#messages');
  if (m.id && box.querySelector(`[data-mid="${m.id}"]`)) return null;
  box.querySelector('.chat-hello')?.remove();
  if (m.id && m.sender_id === state.me.id) {
    const pending = $$('.msg.is-pending', box).find((x) => x._body === m.body);
    if (pending) pending.remove();
  }
  const mine = m.sender_id === state.me.id;
  const at = m.created_at || new Date().toISOString();
  // плашка с днём, если день сменился
  const prev = [...box.querySelectorAll('.msg')].pop();
  if (!prev || new Date(prev.dataset.at).toDateString() !== new Date(at).toDateString()) {
    box.appendChild(h(`<div class="msg-day"><span>${dayLabel(at)}</span></div>`));
  }
  const el = h(`
    <div class="msg ${mine ? 'is-mine' : ''} is-tail" data-mid="${m.id ?? ''}" data-at="${at}">
      ${m.fwd_from ? '<span class="msg-fwd">Переслано от <b></b></span>' : ''}
      ${m.reply_to ? `<button type="button" class="msg-quote" data-goto="${m.reply_to}"><b></b><span></span></button>` : ''}
      <span class="msg-text"></span><span class="msg-meta"><time>${clock(at)}</time>${mine ? tick(false) : ''}</span>
    </div>`);
  el.querySelector('.msg-text').innerHTML = emojify(m.body);
  // одни эмодзи (до трёх) — крупно и без пузыря, как в Telegram
  if (!m.fwd_from && !m.reply_to && /^(?:\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}|\p{Emoji_Modifier})*\s*){1,3}$/u.test(m.body)) {
    el.classList.add('is-emoji');
    el.classList.remove('is-tail');
  }
  el._body = m.body;
  el._m = m;
  if (m.fwd_from) fillFwd(el.querySelector('.msg-fwd'), m.fwd_from);
  if (m.reply_to) fillQuote(el.querySelector('.msg-quote'), m.reply_to);
  if (!m.id) el.classList.add('is-pending');
  // подряд от одного человека — одна группа, «хвостик» только у последнего
  const last = box.lastElementChild;
  if (last && last.classList.contains('msg') && last.classList.contains('is-mine') === mine) {
    last.classList.remove('is-tail');
    last.classList.add('has-next');
  }
  box.appendChild(el);
  if (mine && m.id) updateTicks(el);
  return el;
}
function updateTicks(only) {
  const read = state.otherReadAt;
  (only ? [only] : $$('#messages .msg.is-mine:not(.is-pending)')).forEach((el) => {
    const t = el.querySelector('.tick');
    const isRead = !!read && read >= el.dataset.at;
    if (t && t.classList.contains('is-read') !== isRead) t.outerHTML = tick(isRead);
  });
}
const scrollChat = () => { const b = $('#messages'); b.scrollTo({ top: b.scrollHeight, behavior: 'smooth' }); };

function closeChat() {
  const view = $('#chat-view');
  view.classList.remove('is-open');
  view.inert = true;
  document.body.classList.remove('chat-open');
  state.openChatId = null;
  state.openPeer = null;
  cancelReply();
  // список и так свежий (его обновляет realtime) — просто убираем выделение, без запроса
  $$('#chat-list .chat-row').forEach((r) => r.classList.remove('is-active'));
  updateChatsDot();
}
$('#chat-back').addEventListener('click', closeChat);

const msgInput = $('#msg-input');
const msgSend = $('#msg-send');
msgInput.addEventListener('input', () => {
  msgSend.disabled = !msgInput.value.trim();
  msgInput.style.height = 'auto';
  msgInput.style.height = Math.min(msgInput.scrollHeight, 140) + 'px';
});
msgInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#msg-form').requestSubmit(); }
});
$('#msg-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = msgInput.value.trim();
  const chatId = state.openChatId;
  const peer = state.openPeer;
  if (!body || !chatId) return;
  if (peer && state.blocked.has(peer.id)) { toast(`Вы заблокировали @${peer.username}. Разблокируйте в профиле, чтобы написать`); return; }
  const reply = state.replyTo;
  cancelReply();
  msgInput.value = ''; msgInput.style.height = 'auto'; msgSend.disabled = true;
  msgInput.focus({ preventScroll: true });
  const pending = addMessage({ body, sender_id: state.me.id, chat_id: chatId, reply_to: reply?.id || null }, true);
  scrollChat();
  const ins = { chat_id: chatId, sender_id: state.me.id, body };
  if (reply) ins.reply_to = reply.id;
  const { data, error } = await sb.from('messages').insert(ins).select(MCOLS).single();
  if (error) { pending?.classList.add('is-failed'); toast(errText(error, 'Сообщение не отправлено')); return; }
  rememberMsg(chatId, data);
  if (state.openChatId === chatId) addMessage(data);
  touchChat(chatId, data, peer);
});

// Один канал realtime на всё приложение (не новый на каждую переписку) и только чужие события:
// свои сообщения и свои «прочитано» мы и так знаем — их по сети не гоняем.
function subscribeInbox() {
  if (state.inboxChannel) return;
  const me = state.me.id;
  state.inboxChannel = sb.channel('inbox')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `sender_id=neq.${me}` },
      (payload) => onIncoming(payload.new))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_reads', filter: `user_id=neq.${me}` },
      (payload) => onOtherRead(payload.new))
    // удаления фильтровать нельзя (так устроен Supabase) — приходит только номер сообщения
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages' },
      (payload) => onDeleted(payload.old?.id))
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        // связь с realtime пропадала — могли что-то пропустить: один раз сверяемся с базой
        if (state.rtDropped) { state.rtDropped = false; loadChats(true); if (state.openChatId) syncChat(state.openChatId, state.openPeer); }
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') state.rtDropped = true;
    });
}
function onIncoming(m) {
  if (!m?.chat_id) return;
  rememberMsg(m.chat_id, m);
  if (state.openChatId === m.chat_id) { addMessage(m, true); scrollChat(); markRead(m.chat_id, m.created_at); }
  if (!touchChat(m.chat_id, m)) {
    if (state.chats) loadChats(true); // чата ещё нет в списке (кто-то написал впервые) — список перечитываем один раз
    else if (state.openChatId !== m.chat_id) $$('[data-nav="chats"]').forEach((x) => x.classList.add('has-dot'));
  }
}
function onOtherRead(r) {
  if (!r?.chat_id) return;
  const c = (state.chats || []).find((x) => x.id === r.chat_id);
  if (c) { c.other_read_at = r.read_at; renderChatList(); persist(); }
  if (state.openChatId === r.chat_id) { state.otherReadAt = r.read_at; updateTicks(); }
}

// =====================================================================
// сообщение: меню (правый клик / долгое нажатие), ответ (и свайпом влево), пересылка, удаление
// =====================================================================
const quoteCache = new Map(); // id → сообщение для цитаты (null — удалено)
const msgBox = $('#messages');
const replyBar = h(`<div class="reply-bar" id="msg-reply" hidden><span class="reply-ic">${icon('reply')}</span><span class="reply-main"><b></b><span></span></span><button type="button" class="reply-x" aria-label="Отменить ответ">${icon('close')}</button></div>`);
$('#msg-form').before(replyBar);
replyBar.querySelector('.reply-x').addEventListener('click', () => cancelReply());

const whoName = (uid) => (uid === state.me.id ? (state.me.name || 'Вы') : (state.profiles.get(uid)?.name || state.profiles.get(uid)?.username || ''));
const findMsg = (id) => (cache.msgs.get(state.openChatId)?.list || []).find((m) => m.id === id) || quoteCache.get(id);

function fillQuote(btn, id, final = false) {
  const m = findMsg(id);
  const b = btn.querySelector('b');
  const s = btn.querySelector('span');
  if (m) {
    b.textContent = whoName(m.sender_id);
    s.textContent = m.body.replace(/\s+/g, ' ').slice(0, 120);
    btn.classList.remove('is-unknown', 'is-gone');
  } else if (quoteCache.has(id) || final) {
    b.textContent = '';
    s.textContent = 'Сообщение удалено';
    btn.classList.add('is-gone');
    btn.classList.remove('is-unknown');
  } else {
    s.textContent = '…';
    btn.classList.add('is-unknown');
    hydrateSoon();
  }
}
function fillFwd(x, uid, final = false) {
  x.dataset.uid = uid;
  if (state.profiles.has(uid) || uid === state.me.id) { x.querySelector('b').textContent = whoName(uid); x.classList.remove('is-unknown'); }
  else if (!final) { x.classList.add('is-unknown'); hydrateSoon(); }
}
// цитаты на старые (ещё не загруженные) сообщения и имена «Переслано от» — одним запросом на всё
let hydrateTimer = null;
function hydrateSoon() { clearTimeout(hydrateTimer); hydrateTimer = setTimeout(hydrate, 0); }
async function hydrate() {
  const chatId = state.openChatId;
  const ids = [...new Set($$('.msg-quote.is-unknown', msgBox).map((b) => +b.dataset.goto))].filter((id) => !quoteCache.has(id));
  if (ids.length) {
    const { data, error } = await sb.from('messages').select(MCOLS).in('id', ids);
    if (!error) ids.forEach((id) => quoteCache.set(id, (data || []).find((m) => m.id === id) || null));
  }
  const uids = $$('.msg-fwd.is-unknown', msgBox).map((x) => x.dataset.uid)
    .concat([...quoteCache.values()].filter(Boolean).map((m) => m.sender_id));
  await needProfiles(uids);
  if (state.openChatId !== chatId) return;
  $$('.msg-quote', msgBox).forEach((b) => fillQuote(b, +b.dataset.goto, true));
  $$('.msg-fwd.is-unknown', msgBox).forEach((x) => fillFwd(x, x.dataset.uid, true));
}
// нажали на цитату — к исходному сообщению
msgBox.addEventListener('click', (e) => {
  const q = e.target.closest('.msg-quote');
  if (!q) return;
  const el = msgBox.querySelector(`[data-mid="${q.dataset.goto}"]`);
  if (!el) { if (!q.classList.contains('is-gone')) toast('Это сообщение выше — прокрутите переписку вверх'); return; }
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  el.classList.remove('is-flash'); void el.offsetWidth; el.classList.add('is-flash');
});

function startReply(m) {
  if (!m?.id || !state.social) return;
  state.replyTo = m;
  replyBar.querySelector('b').textContent = whoName(m.sender_id);
  replyBar.querySelector('.reply-main span').textContent = m.body.replace(/\s+/g, ' ').slice(0, 120);
  replyBar.hidden = false;
  msgInput.focus({ preventScroll: true });
}
function cancelReply() { state.replyTo = null; replyBar.hidden = true; }

function msgMenu(el) {
  const m = el._m;
  if (!m?.id) return;
  const mine = m.sender_id === state.me.id;
  const items = [];
  if (state.social) items.push({ label: 'Ответить', icon: 'reply', onClick: () => startReply(m) });
  items.push({ label: 'Копировать', icon: 'copy', onClick: () => { navigator.clipboard?.writeText(m.body); toast('Скопировано'); } });
  if (state.social) items.push({ label: 'Переслать', icon: 'forward', onClick: () => openForward(m) });
  if (mine) {
    items.push({ label: 'Удалить', icon: 'trashLine', danger: true, onClick: () => confirmBox({
      title: 'Удалить сообщение?', text: 'Оно удалится и у Вас, и у собеседника.', ok: 'Удалить', danger: true, onOk: () => deleteMessage(m, true),
    }) });
  } else if (state.social) {
    items.push({ label: 'Удалить у себя', icon: 'trashLine', danger: true, onClick: () => confirmBox({
      title: 'Удалить сообщение у себя?', text: 'У собеседника оно останется.', ok: 'Удалить', danger: true, onOk: () => deleteMessage(m, false),
    }) });
  }
  popMenu(el, items);
}
let touchMenuAt = 0;
msgBox.addEventListener('contextmenu', (e) => {
  const el = e.target.closest('.msg');
  if (!el) return;
  if (Date.now() - touchMenuAt < 1000) { e.preventDefault(); return; } // меню уже открыто долгим нажатием
  if (window.getSelection()?.toString()) return; // выделили текст — обычное меню браузера
  e.preventDefault();
  msgMenu(el);
});
// телефон: долгое нажатие — меню; свайп влево — ответить (как в Telegram)
let press = null;
msgBox.addEventListener('touchstart', (e) => {
  const el = e.target.closest('.msg');
  if (!el || e.touches.length !== 1 || !el._m?.id) return;
  const t = e.touches[0];
  press = { el, x: t.clientX, y: t.clientY, dx: 0, swiping: false };
  press.timer = setTimeout(() => {
    if (!press || press.swiping) return;
    touchMenuAt = Date.now();
    navigator.vibrate?.(10);
    msgMenu(press.el);
    press = null;
  }, 450);
}, { passive: true });
msgBox.addEventListener('touchmove', (e) => {
  if (!press) return;
  const t = e.touches[0];
  const dx = t.clientX - press.x;
  const dy = t.clientY - press.y;
  if (!press.swiping && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { clearTimeout(press.timer); press = null; return; }
  if (Math.abs(dx) > 8) clearTimeout(press.timer);
  if (state.social && dx < -8 && Math.abs(dx) > Math.abs(dy)) {
    press.swiping = true;
    press.dx = Math.max(dx, -80);
    press.el.style.transform = `translateX(${press.dx}px)`;
  }
}, { passive: true });
function endPress() {
  if (!press) return;
  clearTimeout(press.timer);
  const { el, dx, swiping } = press;
  press = null;
  if (!swiping) return;
  el.style.transition = 'transform 0.2s';
  el.style.transform = '';
  setTimeout(() => { el.style.transition = ''; }, 200);
  if (dx <= -55) { navigator.vibrate?.(10); startReply(el._m); }
}
msgBox.addEventListener('touchend', endPress);
msgBox.addEventListener('touchcancel', endPress);

// переслать в другой (или этот же) чат: текст и «Переслано от» база берёт из оригинала
async function openForward(m) {
  if (!state.chats) await loadChats(true);
  const chats = state.chats || [];
  openSheet(`${sheetBar('Переслать')}<div class="sheet-scroll flist" id="fwd-list">${chats.length
    ? chats.map((c) => {
      const p = state.profiles.get(c.other_id) || {};
      return `<button type="button" class="person person-link" data-fwd="${c.id}">${avatar(p, 44)}<span class="person-main"><b>${emojify(p.name || p.username || 'Без имени')}${vbadge(p)}</b><span class="muted">${p.username ? '@' + esc(p.username) : ''}</span></span></button>`;
    }).join('')
    : empty('Чатов пока нет', 'Найдите человека в поиске и напишите ему')}</div>`);
  $('#fwd-list').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-fwd]');
    if (!b || b.disabled) return;
    const chatId = +b.dataset.fwd;
    const peer = state.profiles.get(chats.find((x) => x.id === chatId)?.other_id);
    if (peer && state.blocked.has(peer.id)) { toast(`Вы заблокировали @${peer.username}`); return; }
    b.disabled = true;
    const { data, error } = await sb.from('messages').insert({ chat_id: chatId, sender_id: state.me.id, body: m.body, fwd_of: m.id }).select(MCOLS).single();
    if (error) { b.disabled = false; toast(errText(error, 'Не удалось переслать')); return; }
    closeSheet();
    rememberMsg(chatId, data);
    if (state.openChatId === chatId) { addMessage(data, true); scrollChat(); }
    touchChat(chatId, data, peer);
    toast(peer ? `Переслано: ${peer.name || '@' + peer.username}` : 'Переслано');
  });
}

// своё — удаляется у обоих; чужое — только у себя (база перестаёт его отдавать)
async function deleteMessage(m, everyone) {
  const { error, count } = everyone
    ? await sb.from('messages').delete({ count: 'exact' }).eq('id', m.id)
    : await sb.from('message_hides').insert({ user_id: state.me.id, message_id: m.id });
  if ((error && error.code !== '23505') || (everyone && !count)) { toast('Не получилось удалить'); return; }
  removeMessageLocal(m.chat_id, m.id);
}
function removeMessageLocal(chatId, id) {
  const entry = cache.msgs.get(chatId);
  if (entry) entry.list = entry.list.filter((x) => x.id !== id);
  quoteCache.set(id, null);
  if (state.openChatId === chatId) {
    const top = msgBox.scrollTop;
    msgBox.innerHTML = '';
    renderMessages(msgBox, entry?.list || [], state.openPeer);
    msgBox.scrollTop = top;
    updateTicks();
  }
  const row = (state.chats || []).find((c) => c.id === chatId);
  if (row && entry) {
    const last = entry.list[entry.list.length - 1];
    if (last) { row.last_body = last.body; row.last_sender = last.sender_id; row.last_at = last.created_at; }
    else if (entry.complete) { row.last_body = null; row.last_sender = null; }
    else unstamp('chats');
    renderChatList();
  }
  persist();
}
// собеседник удалил сообщение (или я — с другого устройства)
function onDeleted(id) {
  if (!id) return;
  for (const [chatId, entry] of cache.msgs) {
    if (entry.list.some((m) => m.id === id)) { removeMessageLocal(chatId, id); return; }
  }
  if (quoteCache.get(id)) quoteCache.set(id, null);
}
