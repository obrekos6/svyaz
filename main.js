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

// логотип связи (Logo.jsx из старой связи)
const LOGO_SVG = '<svg viewBox="0 0 28 28" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M20.5648 6.098C24.306 7.27476 27 10.5546 27 14.4177C27 17.1829 25.7305 19.4506 23.5719 21.0631C23.2958 21.2689 23.0432 22.4114 23.6595 23.372C24.2724 24.3326 25.0401 24.7718 24.6563 24.9364C24.4172 25.0394 23.0163 25.0874 22.0061 24.511C20.5614 23.6842 20.154 22.8608 19.8442 22.9329C19.0999 23.1078 18.3187 23.2005 17.5172 23.2005C15.7426 23.2005 14.0824 22.7476 12.6614 21.9654C18.1133 21.413 22.3967 17.0937 22.3967 11.7828C22.3967 9.67288 21.7198 7.72076 20.5648 6.098ZM11.4828 3C16.7192 3 20.9655 6.93168 20.9655 11.7828C20.9655 16.6339 16.7192 20.5656 11.4828 20.5656C10.6813 20.5656 9.90005 20.473 9.15585 20.298C8.84604 20.226 8.43858 21.0494 6.99394 21.8762C5.9837 22.4526 4.58284 22.4045 4.34375 22.3016C3.95986 22.1369 4.72764 21.6978 5.34052 20.7372C5.95676 19.7765 5.7042 18.6341 5.42807 18.4282C3.26953 16.8158 2 14.548 2 11.7828C2 6.93168 6.24636 3 11.4828 3Z"/></svg>';
$$('.logo').forEach((el) => { el.innerHTML = `<span class="logo-ic">${LOGO_SVG}</span><span class="logo-word">связь</span>`; });

// ---------- цвет оформления (как выбор темы в Telegram): 12 цветов кита ----------
// версия сайта: показывается в настройках
const VERSION = 'v1.1.2 beta';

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
const compact = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1).replace('.0', '') + ' млн' : n >= 1e4 ? Math.floor(n / 1e3) + ' тыс.' : String(n));

// статичные иконки
$('#user-back').innerHTML = icon('back');
$('#chat-back').innerHTML = icon('back');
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
  error?.code === 'PT429' ? (error.message || 'Слишком часто. Подождите немного') : fallback;

const skeleton = (n) => Array.from({ length: n }, () => '<div class="skeleton"><span></span><span></span><span></span></div>').join('');
const empty = (title, text) => `<div class="empty"><b>${esc(title)}</b><span>${esc(text)}</span></div>`;

// =====================================================================
// вход в приложение
// =====================================================================
async function startApp(user) {
  state.email = user.email;
  let { data: me } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (!me) {
    await sb.from('profiles').upsert({ id: user.id });
    ({ data: me } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle());
  }
  state.me = me;
  cacheProfiles([me]);
  if (!me?.username) { openSetup(); return; }
  showApp();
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
  const { data, error } = await sb.from('profiles').update({ name, username }).eq('id', state.me.id).select().single();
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
  $('#side-me').innerHTML = `${avatar(state.me, 32)}<span class="side-me-text"><b>${esc(state.me.name)}</b><span>@${esc(state.me.username)}</span></span>`;
}

// ---------- полоска загрузки сверху (как в Instagram): экран меняется сразу, полоска — пока грузятся данные ----------
const loadbar = (() => {
  let n = 0;
  const el = () => $('#loadbar');
  return {
    start() {
      if (n++ > 0) return;
      const b = el();
      b.className = 'loadbar'; void b.offsetWidth;
      b.classList.add('is-loading');
    },
    done() {
      if (n === 0 || --n > 0) return;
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
  if (id === 'feed' && (same || !page.dataset.loaded)) loading(loadFeed());
  if (id === 'chats') loading(loadChats());
  if (id === 'profile') loading(renderMyProfile());
}

function showApp() {
  $('#auth').hidden = true;
  $('#app').hidden = false;
  document.body.classList.add('in-app');
  buildNav();
  renderSideMe();
  loadFollowing();
  selectTab('feed');
  subscribeInbox();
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
async function loadFeed() {
  $('.page[data-page="feed"]').dataset.loaded = '1';
  if (!$('#feed-tabs .feed-tab')) buildFeedTabs();
  $$('#feed-tabs .feed-tab').forEach((b) => b.classList.toggle('is-active', b.dataset.mode === state.feedMode));
  const list = $('#feed-list');
  const token = ++feedToken;
  list.innerHTML = skeleton(2);
  loadSuggest();
  let rows = [], error = null;
  if (state.feedMode === 'rec') {
    ({ data: rows, error } = await sb.rpc('recommended_feed', { p_limit: 40, p_offset: 0 }));
  } else if (state.feedMode === 'new') {
    ({ data: rows, error } = await sb.from('post_feed').select('*').order('created_at', { ascending: false }).limit(40));
  } else {
    await loadFollowing();
    const ids = [...state.following];
    if (ids.length) ({ data: rows, error } = await sb.from('post_feed').select('*').in('author_id', ids).order('created_at', { ascending: false }).limit(40));
  }
  if (token !== feedToken) return;
  if (error) { list.innerHTML = empty('Не удалось загрузить ленту', 'Проверьте соединение'); return; }
  if (!rows?.length) {
    list.innerHTML = state.feedMode === 'follow'
      ? empty('Пока пусто', 'Подпишитесь на кого-нибудь — их публикации появятся здесь')
      : empty('Публикаций пока нет', 'Нажмите «Создать», чтобы написать первую');
    return;
  }
  list.innerHTML = '';
  rows.forEach((p) => list.appendChild(postCard(p)));
}

// ---------- публикация: карточка с реакциями-капсулами ----------
function postCard(p) {
  const el = h(`
    <article class="post" data-id="${p.id}">
      <header class="post-head">
        <button type="button" class="post-author" data-user="${p.author_id}">${avatar(p, 42)}</button>
        <div class="post-who">
          <button type="button" class="post-author post-name" data-user="${p.author_id}"></button>
          <span class="post-meta"><span class="post-user"></span><span class="dot">·</span><time datetime="${p.created_at}" title="${fullDate(p.created_at)}">${timeAgo(p.created_at)}</time></span>
        </div>
        <button type="button" class="icon-btn post-more rp" aria-label="Ещё">${icon('more')}</button>
      </header>
      <div class="post-body"></div>
      <footer class="post-foot">
        <button type="button" class="chip chip-like rp ${p.liked ? 'is-on' : ''}" aria-label="Нравится">
          <span class="chip-ic"><span class="is-line">${icon('heart')}</span><span class="is-fill">${icon('heartFill')}</span></span><span class="chip-n n-likes"></span>
        </button>
        <button type="button" class="chip chip-comment rp" aria-label="Комментарии"><span class="chip-ic">${icon('comment')}</span><span class="chip-n n-comments"></span></button>
        <button type="button" class="chip chip-share rp" aria-label="Поделиться"><span class="chip-ic">${icon('share')}</span></button>
      </footer>
    </article>`);
  el.querySelector('.post-name').textContent = p.name || p.username;
  el.querySelector('.post-user').textContent = '@' + p.username;
  el.querySelector('.post-body').innerHTML = emojify(p.body);
  el._post = p;
  renderCounts(el);
  return el;
}
function renderCounts(el) {
  const p = el._post;
  el.querySelector('.n-likes').textContent = p.likes ? compact(p.likes) : '';
  el.querySelector('.n-comments').textContent = p.comments ? compact(p.comments) : '';
}

document.addEventListener('click', (e) => {
  const card = e.target.closest('.post');
  if (!card?._post) return;
  const p = card._post;
  if (e.target.closest('.post-author')) { openUser(p.author_id); return; }
  if (e.target.closest('.chip-like')) { toggleLike(p); return; }
  if (e.target.closest('.chip-comment')) { openPost(p); return; }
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

function sharePost(p) {
  const text = `${p.name || p.username} в связи:\n${p.body}`;
  if (navigator.share) navigator.share({ text }).catch(() => {});
  else { navigator.clipboard?.writeText(text); toast('Текст публикации скопирован'); }
}

// ---------- маленькое всплывающее меню у кнопки (контекстное меню кита) ----------
function popMenu(anchor, items) {
  closePop();
  const wrap = h(`<div class="pop-wrap"><div class="pop" role="menu"></div></div>`);
  const menu = wrap.firstElementChild;
  items.forEach((it) => {
    const b = h(`<button type="button" class="pop-item ${it.danger ? 'is-danger' : ''}" role="menuitem"><span></span>${icon(it.icon)}</button>`);
    b.firstElementChild.textContent = it.label;
    b.onclick = () => { closePop(); it.onClick(); };
    menu.appendChild(b);
  });
  document.body.appendChild(wrap);
  // справа под кнопкой; если не влезает вниз — над ней
  const r = anchor.getBoundingClientRect();
  const mh = menu.offsetHeight, mw = menu.offsetWidth;
  const below = r.bottom + 6 + mh < window.innerHeight - 12;
  menu.style.top = (below ? r.bottom + 6 : r.top - 6 - mh) + 'px';
  menu.style.left = Math.max(12, Math.min(r.right - mw, window.innerWidth - mw - 12)) + 'px';
  menu.style.transformOrigin = below ? 'top right' : 'bottom right';
  wrap.addEventListener('click', (e) => { if (e.target === wrap) closePop(); });
  requestAnimationFrame(() => wrap.classList.add('is-open'));
}
function closePop() {
  const w = $('.pop-wrap');
  if (!w) return;
  w.classList.remove('is-open');
  w.classList.add('is-closing');
  setTimeout(() => w.remove(), 150);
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
  const items = [{ label: 'Копировать текст', icon: 'copy', onClick: () => { navigator.clipboard?.writeText(p.body); toast('Скопировано'); } }];
  if (!mine) items.push({ label: 'Профиль автора', icon: 'profile', onClick: () => openUser(p.author_id) });
  if (mine) items.push({ label: 'Удалить', icon: 'trashLine', danger: true, onClick: () => confirmBox({
    title: 'Удалить публикацию?', text: 'Её нельзя будет восстановить.', ok: 'Удалить', danger: true, onOk: () => deletePost(p),
  }) });
  popMenu(anchor, items);
}
async function deletePost(p) {
  const { error } = await sb.from('posts').delete().eq('id', p.id);
  if (error) { toast('Не получилось удалить'); return; }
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

// ---------- рекомендации людей справа (ПК) ----------
async function loadSuggest() {
  const box = $('#suggest');
  if (!isDesktop()) return;
  const { data } = await sb.from('profiles').select('*').neq('id', state.me.id).not('username', 'is', null).order('created_at', { ascending: false }).limit(12);
  const people = (data || []).filter((p) => !state.following.has(p.id)).slice(0, 5);
  cacheProfiles(data);
  box.innerHTML = `
    <button type="button" class="person is-me" data-user="${state.me.id}">
      ${avatar(state.me, 44)}<span class="person-main"><b>${esc(state.me.username)}</b><span class="muted">${esc(state.me.name)}</span></span>
    </button>
    ${people.length ? '<div class="suggest-title">Рекомендации для Вас</div>' : ''}
    ${people.map((p) => `
      <div class="person">
        <button type="button" class="person-link" data-user="${p.id}">${avatar(p, 44)}<span class="person-main"><b>${esc(p.username)}</b><span class="muted">${esc(p.name || '')}</span></span></button>
        <button type="button" class="text-btn follow-link" data-follow="${p.id}">Подписаться</button>
      </div>`).join('')}
    <p class="suggest-foot">© 2026 связь</p>`;
}

document.addEventListener('click', async (e) => {
  const u = e.target.closest('[data-user]');
  if (u && !e.target.closest('.post')) { openUser(u.dataset.user); return; }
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
        <div class="compose-who">${avatar(state.me, 32)}<b>${esc(state.me.username)}</b></div>
        <textarea id="compose-text" maxlength="2000" placeholder="Что нового?" rows="6"></textarea>
        <div class="compose-count" id="compose-count">0/2000</div>
      </div>
    </form>`);
  const ta = $('#compose-text');
  const send = $('#compose-send');
  ta.addEventListener('input', () => {
    send.disabled = !ta.value.trim();
    $('#compose-count').textContent = `${ta.value.length}/2000`;
  });
  setTimeout(() => ta.focus(), 260);
  $('#compose-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = ta.value.trim();
    if (!body || send.disabled) return;
    send.disabled = true;
    const { error } = await sb.from('posts').insert({ author_id: state.me.id, body });
    if (error) { send.disabled = false; toast(errText(error, 'Не получилось опубликовать')); return; }
    closeSheet();
    toast('Публикация опубликована');
    state.feedMode = 'new';
    if (state.tab === 'profile') renderMyProfile(); else selectTab('feed');
    loadFeed();
  });
}

// ---------- комментарии ----------
async function openPost(p) {
  openSheet(`
    ${sheetBar('Комментарии')}
    <div class="comments" id="comments">
      <div class="comment is-caption">${avatar(p, 32)}<div><b></b> <span class="c-text"></span><div class="muted">${timeAgo(p.created_at)}</div></div></div>
      <div id="comment-rows">${skeleton(1)}</div>
    </div>
    <form class="composer" id="comment-form">
      ${avatar(state.me, 32)}
      <input id="comment-input" maxlength="1000" placeholder="Комментарий" autocomplete="off">
      <button type="submit" class="text-btn" id="comment-send" disabled>Опубликовать</button>
    </form>`);
  $('#comments .is-caption b').textContent = p.username;
  $('#comments .is-caption .c-text').innerHTML = emojify(p.body);

  const rowsBox = $('#comment-rows');
  const load = async () => {
    const { data } = await sb.from('comments').select('*').eq('post_id', p.id).order('created_at');
    const need = [...new Set((data || []).map((c) => c.author_id))].filter((id) => !state.profiles.has(id));
    if (need.length) { const { data: pr } = await sb.from('profiles').select('*').in('id', need); cacheProfiles(pr); }
    if (!data?.length) { rowsBox.innerHTML = '<div class="comments-none muted">Комментариев пока нет. Начните переписку.</div>'; return; }
    rowsBox.innerHTML = '';
    data.forEach((c) => {
      const a = state.profiles.get(c.author_id) || {};
      const row = h(`<div class="comment">${avatar(a, 32)}<div><b data-user="${c.author_id}"></b> <span class="c-text"></span><div class="muted">${timeAgo(c.created_at)}</div></div></div>`);
      row.querySelector('b').textContent = a.username || '';
      row.querySelector('.c-text').innerHTML = emojify(c.body);
      rowsBox.appendChild(row);
    });
    $('#comments').scrollTop = $('#comments').scrollHeight;
  };
  load();
  const input = $('#comment-input');
  const btn = $('#comment-send');
  input.addEventListener('input', () => { btn.disabled = !input.value.trim(); });
  $('#comment-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = input.value.trim();
    if (!body) return;
    btn.disabled = true;
    const { error } = await sb.from('comments').insert({ post_id: p.id, author_id: state.me.id, body });
    if (error) { btn.disabled = false; toast(errText(error, 'Не отправилось')); return; }
    input.value = '';
    p.comments = (p.comments || 0) + 1;
    $$(`.post[data-id="${p.id}"]`).forEach((c) => { c._post.comments = p.comments; renderCounts(c); });
    load();
  });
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
  else if ($('#chat-view').classList.contains('is-open')) closeChat();
  else if ($('#user-view').classList.contains('is-open')) closeUser();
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
  return `
    <header class="profile-head">
      <div class="profile-ava">${avatar(p, 150)}</div>
      <div class="profile-info">
        <div class="profile-row1"><h2>${esc(p.name || p.username)}</h2><div class="profile-actions">${actions}</div></div>
        <ul class="stats">
          <li><b>${compact(s.posts)}</b> ${plural(s.posts, 'публикация', 'публикации', 'публикаций')}</li>
          <li><b class="st-followers">${compact(s.followers)}</b> <span class="st-followers-l">${plural(s.followers, 'подписчик', 'подписчика', 'подписчиков')}</span></li>
          <li><b>${compact(s.following)}</b> ${plural(s.following, 'подписка', 'подписки', 'подписок')}</li>
        </ul>
        <div class="profile-name">@${esc(p.username)}</div>
        ${p.bio ? `<p class="profile-bio">${emojify(p.bio)}</p>` : ''}
      </div>
    </header>
    <div class="profile-tabs"><span class="is-active">Публикации</span></div>`;
}

// публикации человека — теми же карточками, что и в ленте
async function fillGrid(box, authorId) {
  box.innerHTML = skeleton(1);
  const { data } = await sb.from('post_feed').select('*').eq('author_id', authorId).order('created_at', { ascending: false }).limit(60);
  if (!data?.length) {
    box.innerHTML = authorId === state.me.id
      ? `<div class="empty-cta"><b>Поделитесь первой публикацией</b><span class="muted">Она появится в Вашем профиле</span><button type="button" class="btn is-accent rp" id="first-post">Создать публикацию</button></div>`
      : empty('Публикаций пока нет', '');
    $('#first-post')?.addEventListener('click', openCompose);
    return;
  }
  box.innerHTML = '';
  data.forEach((p) => box.appendChild(postCard(p)));
}

async function renderMyProfile() {
  const root = $('#profile-root');
  const stats = await profileStats(state.me.id);
  root.innerHTML = profileHeader(state.me, stats, `
      <button type="button" class="btn rp" id="edit-profile">Редактировать профиль</button>
      <button type="button" class="btn btn-icon rp" id="open-settings" aria-label="Настройки">${icon('gear')}</button>`) +
    '<div class="feed-list profile-posts" id="my-grid"></div>';
  $('#edit-profile').onclick = openEditProfile;
  $('#open-settings').onclick = openSettings;
  await fillGrid($('#my-grid'), state.me.id);
}

function openUser(id) { return loading(openUserView(id)); }
async function openUserView(id) {
  closeAllSheets();
  if (id === state.me.id) { selectTab('profile'); return; }
  const view = $('#user-view');
  const body = $('#user-body');
  body.innerHTML = skeleton(1);
  $('#user-title').textContent = '';
  view.classList.add('is-open');
  view.inert = false;
  const [{ data: p }, stats] = await Promise.all([sb.from('profiles').select('*').eq('id', id).single(), profileStats(id)]);
  if (!p) { body.innerHTML = empty('Профиль не найден', ''); return; }
  cacheProfiles([p]);
  $('#user-title').textContent = p.username;
  const fol = () => state.following.has(id);
  const followBtn = () => `<button type="button" class="btn rp ${fol() ? '' : 'is-accent'}" id="follow-btn">${fol() ? 'Вы подписаны' : 'Подписаться'}</button>`;
  body.innerHTML = profileHeader(p, stats, followBtn() + '<button type="button" class="btn rp" id="write-btn"><span class="only-desk">Отправить сообщение</span><span class="only-mobile">Написать</span></button>') +
    '<div class="feed-list profile-posts" id="user-grid"></div>';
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
      stats.followers += on ? 1 : -1;
      $('.st-followers', body).textContent = compact(stats.followers);
      $('.st-followers-l', body).textContent = plural(stats.followers, 'подписчик', 'подписчика', 'подписчиков');
      btn.outerHTML = followBtn();
      bindFollow();
    };
  };
  bindFollow();
  $('#write-btn').onclick = () => startChatWith(p);
  await fillGrid($('#user-grid'), id);
}
function closeUser() {
  const view = $('#user-view');
  if (!view.classList.contains('is-open')) return;
  view.classList.remove('is-open');
  view.inert = true;
}
$('#user-back').addEventListener('click', closeUser);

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
    const { data, error } = await sb.from('profiles').update({ name, username, bio }).eq('id', state.me.id).select().single();
    if (error) return shakeBox($('#edit-username-box'), sub, error.code === '23505' ? 'Этот юзернейм уже занят' : 'Не получилось сохранить');
    state.me = data; cacheProfiles([data]);
    renderSideMe();
    buildNav();
    closeSheet();
    // если под редактированием лежат настройки — в их шапке сразу новое имя
    const head = $('.kset-head');
    if (head) head.innerHTML = `${avatar(state.me, 96)}<b>${emojify(state.me.name)}</b><span>${esc(state.email)} • @${esc(state.me.username)}</span>`;
    toast('Профиль сохранён');
    if (state.tab === 'profile') renderMyProfile();
  });
}

// =====================================================================
// поиск
// =====================================================================
const personRow = (p) => `
  <button type="button" class="person person-link" data-user="${p.id}">
    ${avatar(p, 44)}<span class="person-main"><b>${esc(p.username)}</b><span class="muted">${esc(p.name || '')}</span></span>
  </button>`;

const searchInput = $('#people-search');
const searchBox = $('#people-results');
function setSearching(on) {
  searchBox.hidden = !on;
  $('#feed-main').hidden = on;
  $('#search-clear').hidden = !searchInput.value;
}
async function showSuggestedPeople() {
  const { data } = await sb.from('profiles').select('*').neq('id', state.me.id).not('username', 'is', null).order('created_at', { ascending: false }).limit(30);
  if (searchInput.value.trim()) return;
  cacheProfiles(data);
  searchBox.innerHTML = data?.length
    ? '<div class="list-title">Люди в связи</div>' + data.map(personRow).join('')
    : empty('Здесь пока только Вы', 'Позовите друзей в связь');
}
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
  searchTimer = setTimeout(async () => {
    const { data } = await sb.from('profiles').select('*').or(`username.ilike.%${q}%,name.ilike.%${q}%`).neq('id', state.me.id).not('username', 'is', null).limit(30);
    if (cleanQ(searchInput.value) !== q) return;
    cacheProfiles(data);
    searchBox.innerHTML = data?.length ? data.map(personRow).join('') : empty('Ничего не найдено', 'Проверьте юзернейм');
  }, 250);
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
  { version: '1.1.2 beta', items: [
    { ic: LOCK_IC, color: '#5856D6', title: 'Безопасность',
      text: 'Закрыты уязвимости, найденные при проверке. Добавлена защита от спама: если отправлять публикации, комментарии или сообщения слишком часто, связь попросит немного подождать.' },
  ] },
  { version: '1.1.1 beta', items: [
    { ic: icon('heartFill'), color: '#FF3B30', title: 'Лайки',
      text: 'Кнопка лайка больше не пропадает после нажатия.' },
    { ic: icon('palette'), big: true, color: '#AF52DE', title: 'Иконки',
      text: 'Кнопка настроек в профиле стоит ровно по центру, а контурная иконка чатов совпадает по форме с залитой.' },
    { ic: LOAD_IC, color: '#0088FF', title: 'Переходы',
      text: 'Разделы, профили и переписки открываются сразу, а пока загружаются данные, вверху экрана видна полоска загрузки.' },
  ] },
  { version: '1.1.0 beta', items: [
    { ic: icon('palette'), big: true, color: '#AF52DE', title: 'Новые иконки',
      text: 'Иконки во всём приложении стали аккуратнее и выполнены в едином стиле. Выбранный раздел в нижнем меню теперь выделяется заливкой.' },
    { ic: SHEETS_IC, color: '#FF9500', title: 'Новые шторки',
      text: 'Окна открываются друг поверх друга: например, при изменении профиля настройки не исчезают, а уходят на задний план.' },
    { ic: icon('chatsFill'), color: '#0088FF', title: 'Обновлённый интерфейс',
      text: 'Новый вид списка чатов и переписки: поиск по чатам, плашки с датами, время и отметки о прочтении в каждом сообщении. Подтверждения действий появляются снизу экрана.' },
    { ic: icon('done'), color: '#34C759', title: 'Исправления ошибок',
      text: 'Профиль другого человека теперь полностью помещается на экране телефона. Также исправлены другие ошибки и повышена стабильность.' },
  ] },
  { version: '1.0.0 beta', items: [
    { ic: icon('feedFill'), color: '#0088FF', title: 'Лента',
      text: 'Делитесь мыслями, ставьте лайки и обсуждайте публикации в комментариях. Во вкладке «Для Вас» — рекомендации, в «Подписках» — публикации тех, на кого Вы подписаны.' },
    { ic: icon('editFill'), color: '#FF9500', title: 'Профиль и подписки',
      text: 'Расскажите о себе, выберите юзернейм и подписывайтесь на интересных людей. Найти человека можно через поиск.' },
    { ic: icon('chatsFill'), color: '#34C759', title: 'Личные сообщения',
      text: 'Переписывайтесь один на один — новые сообщения приходят сразу, без обновления страницы.' },
    { ic: icon('mailFill'), color: '#5856D6', title: 'Вход по почте',
      text: 'Пароль не нужен: достаточно адреса почты и кода из письма.' },
    { ic: icon('palette'), big: true, color: '#FF2D55', title: 'Цвет оформления',
      text: 'Выберите один из двенадцати цветов — в него окрасятся кнопки, ссылки и значки.' },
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

function openSettings() {
  const cur = (localStorage.getItem('svyaz-accent') || '#0088FF').toUpperCase();
  openSheet(`
    ${sheetBar('Настройки')}
    <div class="sheet-scroll kset">
      <div class="kset-head">
        ${avatar(state.me, 96)}
        <b>${emojify(state.me.name)}</b>
        <span>${esc(state.email)} • @${esc(state.me.username)}</span>
      </div>
      <div class="kset-group">
        ${setRow('set-edit', 'editFill', '#FF8D28', 'Изменить профиль')}
        ${setRow('set-share', 'shareFill', '#34C759', 'Поделиться профилем')}
      </div>
      <div class="kset-title">Оформление</div>
      <div class="kset-group">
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
    onOk: async () => { await sb.auth.signOut(); location.reload(); },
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

async function loadChats() {
  const list = $('#chat-list');
  if (!list.children.length) list.innerHTML = skeleton(2);
  const { data: chats, error } = await sb.rpc('my_chats');
  if (error) { list.innerHTML = empty('Не удалось загрузить', 'Проверьте соединение'); return; }
  const need = [...new Set(chats.map((c) => c.other_id))].filter((id) => !state.profiles.has(id));
  if (need.length) { const { data: pr } = await sb.from('profiles').select('*').in('id', need); cacheProfiles(pr); }
  state.chats = chats;
  const unread = chats.some((c) => c.unread > 0 && c.id !== state.openChatId);
  $$('[data-nav="chats"]').forEach((x) => x.classList.toggle('has-dot', unread));
  renderChatList();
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
            <b class="chat-name"></b>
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

// отметить переписку прочитанной (галочки ✓✓ у собеседника, счётчик в списке)
function markRead(chatId, lastAt) {
  const now = new Date().toISOString();
  const read_at = lastAt && lastAt > now ? lastAt : now;
  sb.from('chat_reads').upsert({ chat_id: chatId, user_id: state.me.id, read_at }).then(() => {});
  const c = (state.chats || []).find((x) => x.id === chatId);
  if (c) c.unread = 0;
}

function openChat(chatId, p) { return loading(openChatView(chatId, p)); }
async function openChatView(chatId, p) {
  state.openChatId = chatId;
  state.otherReadAt = null;
  $$('#chat-list .chat-row').forEach((r) => {
    const on = +r.dataset.chat === chatId;
    r.classList.toggle('is-active', on);
    if (on) r.querySelector('.chat-badge')?.remove();
  });
  const view = $('#chat-view');
  $('#chat-title b').innerHTML = emojify(p.name || p.username || 'Без имени');
  $('#chat-title .muted').textContent = p.username ? '@' + p.username : '';
  $('#chat-ava').innerHTML = avatar(p, 36);
  $('#chat-title').onclick = $('#chat-ava').onclick = () => p.id && openUser(p.id);
  const box = $('#messages');
  box.innerHTML = '';
  view.classList.add('is-open');
  view.inert = false;
  document.body.classList.add('chat-open');
  const [{ data }, { data: reads }] = await Promise.all([
    sb.from('messages').select('*').eq('chat_id', chatId).order('created_at').limit(300),
    sb.from('chat_reads').select('read_at').eq('chat_id', chatId).neq('user_id', state.me.id).maybeSingle(),
  ]);
  if (state.openChatId !== chatId) return;
  state.otherReadAt = reads?.read_at || null;
  box.innerHTML = '';
  if (!data?.length) box.innerHTML = `<div class="chat-hello">${avatar(p, 96)}<b></b><span class="muted">Напишите первое сообщение</span></div>`;
  box.querySelector('.chat-hello b')?.append(p.name || p.username || '');
  (data || []).forEach(addMessage);
  box.scrollTop = box.scrollHeight;
  markRead(chatId, data?.length ? data[data.length - 1].created_at : null);
  if (state.chatChannel) sb.removeChannel(state.chatChannel);
  state.chatChannel = sb.channel('chat-' + chatId)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `chat_id=eq.${chatId}` },
      (payload) => {
        if (state.openChatId !== chatId) return;
        addMessage(payload.new); scrollChat();
        if (payload.new.sender_id !== state.me.id) markRead(chatId, payload.new.created_at);
      })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_reads', filter: `chat_id=eq.${chatId}` },
      (payload) => {
        if (state.openChatId !== chatId || !payload.new || payload.new.user_id === state.me.id) return;
        state.otherReadAt = payload.new.read_at;
        updateTicks();
      })
    .subscribe();
  setTimeout(() => $('#msg-input').focus({ preventScroll: true }), 300);
}

// одно сообщение: текст + время с галочками внутри пузыря, как в Telegram
function addMessage(m) {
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
      <span class="msg-text"></span><span class="msg-meta"><time>${clock(at)}</time>${mine ? tick(false) : ''}</span>
    </div>`);
  el.querySelector('.msg-text').innerHTML = emojify(m.body);
  el._body = m.body;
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
  $$('#chat-list .chat-row').forEach((r) => r.classList.remove('is-active'));
  if (state.chatChannel) { sb.removeChannel(state.chatChannel); state.chatChannel = null; }
  if (state.tab === 'chats') loadChats();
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
  if (!body || !chatId) return;
  msgInput.value = ''; msgInput.style.height = 'auto'; msgSend.disabled = true;
  msgInput.focus({ preventScroll: true });
  const pending = addMessage({ body, sender_id: state.me.id });
  scrollChat();
  const { data, error } = await sb.from('messages').insert({ chat_id: chatId, sender_id: state.me.id, body }).select().single();
  if (error) { pending?.classList.add('is-failed'); toast(errText(error, 'Сообщение не отправлено')); return; }
  if (state.openChatId === chatId) addMessage(data);
});

function subscribeInbox() {
  if (state.inboxChannel) return;
  state.inboxChannel = sb.channel('inbox')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
      if (state.tab === 'chats') loadChats();
      if (payload.new.sender_id !== state.me.id && state.openChatId !== payload.new.chat_id) {
        $$('[data-nav="chats"]').forEach((x) => x.classList.add('has-dot'));
      }
    })
    .subscribe();
}
