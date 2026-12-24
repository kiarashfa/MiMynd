// On the 404 page only: a missing address under a language ('/MiMynd/fa/...') goes on to the page in
// that language. A same-site file, so the page's security policy allows it.
(() => {
  const { src, dataset } = document.currentScript;
  const base = new URL('.', src).pathname;
  const first = location.pathname.slice(base.length).split('/')[0];
  if (!location.pathname.startsWith(base)) return;
  if ((dataset.languages || '').split(' ').includes(first))
    location.replace(`${base}${first}/404/`);
})();
