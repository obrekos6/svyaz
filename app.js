// Защита от встраивания в чужой сайт (кликджекинг): внутри фрейма связь не показывается
if (window.top !== window.self) {
  document.documentElement.style.display = 'none';
  try { window.top.location.replace(window.location.href); } catch (e) { /* чужой сайт не пустил — просто не показываемся */ }
}

// Поле «Почта» — поведение 1:1 из RepoPart (LoginForm.jsx)
const form = document.getElementById('login-form');
const box = document.getElementById('email-box');
const input = document.getElementById('auth-email');
const loginBtn = document.getElementById('login-btn');
const loginSubtitle = document.getElementById('login-subtitle');
const LOGIN_SUBTITLE = loginSubtitle.textContent;

// Запросы к серверу не висят вечно: если провайдер «душит» соединение, через 20 с запрос
// обрывается и человек видит ошибку, а не бесконечно нажатую кнопку.
// Таймер не сбрасываем: после полного ответа abort уже ничего не делает.
const API_TIMEOUT = 20000;
const bodySize = (b) => {
  if (b instanceof Blob) return b.size;
  let n = 0;
  if (b instanceof FormData) for (const v of b.values()) if (v instanceof Blob) n += v.size;
  return n;
};
const fetchT = (url, opts = {}) => {
  const c = new AbortController();
  const s = opts.signal;
  if (s) { if (s.aborted) c.abort(); else s.addEventListener('abort', () => c.abort(), { once: true }); }
  // загрузке файла нужно больше времени: не меньше 2 минут, для больших — исходя из скорости от 20 КБ/с
  const size = bodySize(opts.body);
  setTimeout(() => c.abort(), size ? Math.max(120000, size / 20) : API_TIMEOUT);
  return fetch(url, { ...opts, signal: c.signal });
};
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { global: { fetch: fetchT } });
let currentEmail = '';

// понятные сообщения вместо английских ошибок Supabase
const humanError = (err) => {
  const m = (err && err.message) || '';
  if (/rate limit|too many|security purposes/i.test(m)) return 'Слишком много попыток. Подождите минуту';
  if (/abort/i.test(m)) return 'Сервер не отвечает. Попробуйте другой интернет';
  if (/expired|invalid/i.test(m)) return 'Неверный или устаревший код';
  // «Failed to fetch» (Chrome), «Load failed» (Safari), «NetworkError» (Firefox)
  if (/fetch|network|load failed/i.test(m) || (err && err.status === 0)) return 'Нет связи с сервером. Попробуйте другой интернет';
  if (/not authorized|sending|smtp/i.test(m)) return 'Не удалось отправить письмо. Попробуйте позже';
  return 'Что-то пошло не так. Попробуйте ещё раз';
};

const showLoginError = (text) => {
  loginSubtitle.textContent = text;
  loginSubtitle.classList.add('is-error');
};

let shakeTimer = null;
let errorTimer = null;

// Android-ripple на кнопках: круг растёт из точки нажатия,
// пока палец зажат, и гаснет после отпускания
// делегирование: работает и для кнопок, созданных позже (.auth-btn и .rp)
document.addEventListener('pointerdown', (e) => {
  const btn = e.target.closest('.auth-btn, .rp');
  if (!btn || btn.disabled) return;
  {
    const r = btn.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const radius = Math.hypot(Math.max(x, r.width - x), Math.max(y, r.height - y));
    // как в Telegram: круг сразу во всю высоту кнопки, поэтому волна расходится только влево и вправо
    const start = Math.min(1, Math.max(y, r.height - y) / radius);

    const wave = document.createElement('span');
    wave.className = 'ripple';
    wave.style.setProperty('--s0', start.toFixed(3));
    wave.style.width = wave.style.height = radius * 2 + 'px';
    wave.style.left = x - radius + 'px';
    wave.style.top = y - radius + 'px';
    btn.appendChild(wave);

    const born = performance.now();
    const release = () => {
      const wait = Math.max(0, 300 - (performance.now() - born));
      setTimeout(() => {
        wave.classList.add('is-fading');
        setTimeout(() => wave.remove(), 300);
      }, wait);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  }
});

const vibrate = () => {
  if (navigator.vibrate) navigator.vibrate(60);
};

const triggerShake = () => {
  box.classList.add('is-error');
  box.classList.remove('is-shaking');
  void box.offsetWidth; // перезапуск анимации
  box.classList.add('is-shaking');
  vibrate();
  input.focus();

  clearTimeout(shakeTimer);
  clearTimeout(errorTimer);
  shakeTimer = setTimeout(() => box.classList.remove('is-shaking'), 500);
  errorTimer = setTimeout(() => box.classList.remove('is-error'), 2000);
};

// активное/неактивное состояние поля задаёт CSS (style.css), JS только сбрасывает ошибку
input.addEventListener('input', () => {
  box.classList.remove('is-error');
  loginSubtitle.textContent = LOGIN_SUBTITLE;
  loginSubtitle.classList.remove('is-error');
});

// отправка письма с кодом; Supabase сам создаст аккаунт, если почта новая
const sendCode = (email) => sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (loginBtn.disabled) return;
  const email = input.value.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    triggerShake();
    return;
  }

  loginBtn.disabled = true;
  const { error } = await sendCode(email);
  loginBtn.disabled = false;

  if (error) {
    console.warn('вход:', error);
    showLoginError(humanError(error));
    triggerShake();
    return;
  }
  currentEmail = email;
  openCodeScreen(email);
});

// ===== шаг 2: ввод кода =====
const CODE_LENGTH = 6; // длина кода выставлена в Supabase: Auth → Email → Email OTP length
const loginScreen = form;
const codeScreen = document.getElementById('code-screen');
const cellsBox = document.getElementById('code-cells');
const codeInput = document.getElementById('code-input');
const resendBtn = document.getElementById('code-resend');

codeInput.maxLength = CODE_LENGTH;
const cells = Array.from({ length: CODE_LENGTH }, () => {
  const c = document.createElement('div');
  c.className = 'code-cell';
  cellsBox.insertBefore(c, codeInput);
  return c;
});

const renderCells = () => {
  const v = codeInput.value;
  const focused = document.activeElement === codeInput;
  cells.forEach((c, i) => {
    c.textContent = v[i] || '';
    c.classList.toggle('is-filled', i < v.length);
    c.classList.toggle('is-active', focused && i === Math.min(v.length, CODE_LENGTH - 1) && i >= v.length);
  });
};

const auth = document.getElementById('auth');

// Переход между экранами: только переключение классов, раскладка не трогается.
// inert не даёт нажать/сфокусировать что-то на скрытом экране.
const setupScreen = document.getElementById('setup-screen');
const screens = [loginScreen, codeScreen, setupScreen];

const showScreen = (show, back = false) => {
  document.documentElement.classList.remove('signed-in'); // экран входа или анкеты — показываем
  if (show.classList.contains('is-shown')) return;
  if (document.activeElement) document.activeElement.blur();

  screens.forEach((sc) => {
    if (sc === show || !sc.classList.contains('is-shown')) return;
    sc.classList.remove('is-shown');
    sc.classList.toggle('is-left', !back);
    sc.inert = true;
  });

  show.classList.remove('is-left');
  show.classList.add('is-shown');
  show.inert = false;

  auth.classList.toggle('on-code', show === codeScreen);
};

let resendTimer = null;
const startResendCountdown = () => {
  let left = 60;
  resendBtn.disabled = true;
  clearInterval(resendTimer);
  const tick = () => {
    resendBtn.textContent = left > 0 ? `Отправить снова через ${left} с` : 'Не пришёл код?';
    if (left <= 0) { resendBtn.disabled = false; clearInterval(resendTimer); }
    left--;
  };
  tick();
  resendTimer = setInterval(tick, 1000);
};

function openCodeScreen(email) {
  document.getElementById('code-email').textContent = email;
  resetCode();
  showScreen(codeScreen);
  codeInput.focus({ preventScroll: true });
  startResendCountdown();
}

// Пока код проверяется или показывается ошибка — поле заблокировано.
// Так зажатая клавиша не может набрать код повторно и запустить кучу ошибок.
let codeBusy = false;
let codeTimers = [];

const clearCodeTimers = () => { codeTimers.forEach(clearTimeout); codeTimers = []; };

const resetCode = () => {
  clearCodeTimers();
  codeBusy = false;
  codeInput.readOnly = false;
  cellsBox.classList.remove('is-error', 'is-shaking');
  codeInput.value = '';
  renderCells();
};

const codeError = () => {
  cellsBox.classList.add('is-error');
  cellsBox.classList.remove('is-shaking');
  void cellsBox.offsetWidth;
  cellsBox.classList.add('is-shaking');
  vibrate();
  codeTimers.push(setTimeout(() => cellsBox.classList.remove('is-shaking'), 500));
  codeTimers.push(setTimeout(resetCode, 900));
};

const submitCode = async (code) => {
  codeBusy = true;
  codeInput.readOnly = true;
  const { error } = await sb.auth.verifyOtp({ email: currentEmail, token: code, type: 'email' });
  if (error) { codeError(); return; }
  clearInterval(resendTimer);
  const { data: u } = await sb.auth.getUser();
  startApp(u.user);
};

// сохранённый вход из памяти браузера — читаем сами, без запроса к серверу
const savedUser = () => {
  try {
    const s = JSON.parse(localStorage.getItem(sb.auth.storageKey) || 'null');
    return s?.user?.id ? s.user : null;
  } catch { return null; }
};

// уже вошёл раньше — сразу в приложение (startApp — в main.js), не дожидаясь сервера:
// если вход устарел, Supabase обновит его сам при первом запросе, а если вход отозван —
// придёт SIGNED_OUT, и main.js вернёт на экран входа.
// ждём DOMContentLoaded: к этому моменту main.js уже выполнен
document.addEventListener('DOMContentLoaded', async () => {
  const user = savedUser();
  if (user) { startApp(user); return; }
  const { data } = await sb.auth.getSession();
  if (data.session?.user) startApp(data.session.user);
  else document.documentElement.classList.remove('signed-in');
});

// зажатая клавиша: автоповтор игнорируем, одна цифра на одно нажатие
codeInput.addEventListener('keydown', (e) => {
  if (codeBusy || (e.repeat && e.key !== 'Backspace')) e.preventDefault();
});

codeInput.addEventListener('input', () => {
  if (codeBusy) return;
  codeInput.value = codeInput.value.replace(/\D/g, '').slice(0, CODE_LENGTH);
  renderCells();
  if (codeInput.value.length === CODE_LENGTH) submitCode(codeInput.value);
});
codeInput.addEventListener('focus', renderCells);
codeInput.addEventListener('blur', renderCells);

document.getElementById('code-back').addEventListener('click', () => {
  clearInterval(resendTimer);
  resetCode();
  showScreen(loginScreen, true);
});

resendBtn.addEventListener('click', async () => {
  startResendCountdown();
  await sendCode(currentEmail);
});

