// Запускается раньше всего остального, ещё до того как страница нарисована.
// Если в браузере сохранён вход — экран входа сразу прячем: человек уже вошёл,
// и при обновлении страницы он не должен видеть форму входа, пока грузится приложение.
try {
  for (let i = 0; i < localStorage.length; i++) {
    if (/^sb-.+-auth-token$/.test(localStorage.key(i))) { document.documentElement.classList.add('signed-in'); break; }
  }
} catch (e) { /* память браузера недоступна — просто покажем экран входа */ }

// тема: «авто» (как на устройстве), светлая или тёмная. Ставим до первой отрисовки, чтобы не мигало
(() => {
  const root = document.documentElement;
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const read = () => { try { return localStorage.getItem('svyaz-theme') || 'auto'; } catch (e) { return 'auto'; } };
  const apply = (pref = read()) => {
    const dark = pref === 'dark' || (pref === 'auto' && system.matches);
    root.dataset.theme = dark ? 'dark' : 'light';
    const scheme = document.querySelector('meta[name="color-scheme"]');
    if (scheme) scheme.content = dark ? 'dark' : 'light';
    let bar = document.querySelector('meta[name="theme-color"]');
    if (!bar) { bar = document.createElement('meta'); bar.name = 'theme-color'; document.head.appendChild(bar); }
    bar.content = dark ? '#000000' : '#FFFFFF';
  };
  apply();
  system.addEventListener?.('change', () => apply());
  window.themePref = read;
  window.setTheme = (pref) => {
    try { localStorage.setItem('svyaz-theme', pref); } catch (e) { /* не запомним — применим только сейчас */ }
    apply(pref);
  };
})();
