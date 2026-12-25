// Runs in the head of every page, before the first paint: applies the saved display preferences
// and paints the profile picture and name. A same-site file, so the page's security policy allows
// it without inline scripts. Before that it sends the visitor on in two cases of language.
(() => {
  const root = document.documentElement;
  const { src, dataset } = document.currentScript;
  const base = new URL('.', src).pathname;
  const languages = (dataset.languages || '').split(' ').filter(Boolean);
  const stored = (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };

  // Dropbox answers only to the English You page. Whoever started in another language goes on to the
  // same page there, with the answer.
  const back = stored('mimynd:dropbox-lang');
  if (
    location.pathname === `${base}user/` &&
    /[?&]state=/.test(location.search) &&
    /[?&](code|error)=/.test(location.search) &&
    languages.includes(back)
  ) {
    localStorage.removeItem('mimynd:dropbox-lang');
    location.replace(`${base}${back}/user/${location.search}`);
    return;
  }

  // The installed app always starts at the same address. It opens in the language chosen last.
  const home = (lang) => (languages.includes(lang) ? `${base}${lang}/` : base);
  const chosen = stored('mimynd:lang');
  if (
    chosen &&
    chosen !== root.lang &&
    location.pathname === home(root.lang) &&
    !document.referrer.startsWith(location.origin) &&
    (navigator.standalone || matchMedia('(display-mode: standalone)').matches)
  ) {
    location.replace(home(chosen));
    return;
  }

  const read = () => {
    try {
      return JSON.parse(localStorage.getItem('mimynd:prefs') || '{}');
    } catch {
      return {};
    }
  };

  const p = read();
  if (p.theme === 'light' || p.theme === 'dark') root.dataset.theme = p.theme;
  if (p.contrast === 'more') root.dataset.contrast = 'more';
  if (p.motion === 'reduce') root.dataset.motion = 'reduce';
  const size = ['100%', '112.5%', '125%', '150%'][p.textSize];
  if (size) root.style.fontSize = size;
  if (p.bests === 'hide') root.dataset.bests = 'hide';
  if (p.digits === 'latin') root.dataset.digits = 'latin';

  window.__paintAvatars = () => {
    let marks = {};
    try {
      marks = JSON.parse(document.getElementById('mimynd-marks')?.textContent || '{}');
    } catch {
      marks = {};
    }
    const prefs = read();
    const pic =
      prefs.picture && typeof prefs.picture === 'object'
        ? prefs.picture
        : { kind: 'mark', id: 'sprout' };
    for (const el of document.querySelectorAll('[data-avatar]')) {
      el.replaceChildren();
      el.dataset.kind = pic.kind;
      delete el.dataset.mono;
      if (pic.kind === 'photo' && /^data:image\/(webp|jpeg|png);base64,/.test(String(pic.data))) {
        const img = document.createElement('img');
        img.src = pic.data;
        img.alt = '';
        el.append(img);
      } else if (pic.kind === 'mono') {
        el.dataset.mono = String(pic.color);
        const span = document.createElement('span');
        span.textContent = String(pic.letters).slice(0, 2);
        el.append(span);
      } else {
        el.dataset.kind = 'mark';
        el.innerHTML = marks[pic.id] || marks.sprout || '';
      }
    }
    const name = typeof prefs.name === 'string' ? prefs.name.trim() : '';
    for (const el of document.querySelectorAll('[data-profile-name]')) {
      el.textContent = name || el.dataset.fallback || '';
    }
  };

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', () => window.__paintAvatars());
  else window.__paintAvatars();
})();
