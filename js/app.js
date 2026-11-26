/* Certificate Generator — application shell: routing, navigation, ambient background */
(function (global) {
  'use strict';
  const CG = global.CG;
  const { $, $$ } = CG.util;

  const ROUTES = { studio: 'Studio', history: 'History', verify: 'Verify' };
  let current = null;
  let first = true;
  let navToken = 0;

  function parseHash() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, query] = raw.split('?');
    const name = (path || '').split('/')[0];
    const params = {};
    if (query) query.split('&').forEach((kv) => { const i = kv.indexOf('='); if (i > 0) params[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1)); });
    return { name: ROUTES[name] ? name : 'studio', params };
  }

  function moveIndicator(name) {
    const ind = $('#navInd');
    const link = $(`#nav .nav-link[data-route="${name}"]`);
    if (!ind || !link || !link.offsetWidth) return;
    ind.style.width = link.offsetWidth - 28 + 'px';
    ind.style.transform = `translateX(${link.offsetLeft + 14}px)`;
  }

  function markActive(name) {
    $$('.nav-link, .tab-link').forEach((a) => {
      const on = a.dataset.route === name;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    moveIndicator(name);
  }

  async function navigate() {
    const { name, params } = parseHash();
    const view = $('#view');
    const token = ++navToken;
    markActive(name);
    document.title = `${ROUTES[name]} | Certificate Generator`;
    if (current) {
      if (!CG.util.reducedMotion()) {
        view.classList.add('is-leaving');
        await CG.util.sleep(140);
        if (token !== navToken) return;
      }
      CG.views[current].unmount();
    }
    view.innerHTML = '';
    view.classList.remove('is-leaving', 'is-entering');
    current = name;
    CG.views[name].mount(view, params);
    CG.ui.hydrateIcons(view);
    void view.offsetWidth;
    view.classList.add('is-entering');
    setTimeout(() => view.classList.remove('is-entering'), 900);
    if (!first) { global.scrollTo(0, 0); view.focus({ preventScroll: true }); }
    first = false;
  }

  function refreshBadge() {
    const n = CG.store.history().length;
    const el = $('#historyCount');
    el.textContent = n > 99 ? '99+' : String(n);
    el.hidden = n === 0;
    moveIndicator(parseHash().name);
  }

  function buildFx() {
    const fx = $('#fx');
    const img = document.createElement('img');
    img.className = 'fx-rosette';
    img.alt = '';
    img.src = CG.templates.art.rosette('#b08a3e', 900);
    fx.appendChild(img);
    const rnd = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < 14; i++) {
      const s = document.createElement('span');
      s.className = 'fx-speck' + (i % 3 === 0 ? ' round' : '');
      s.style.cssText = `--x:${rnd(3, 96).toFixed(1)}%;--y:${rnd(30, 98).toFixed(1)}%;--s:${rnd(4, 9).toFixed(1)}px;--d:${rnd(14, 28).toFixed(1)}s;--delay:${(-rnd(0, 24)).toFixed(1)}s`;
      fx.appendChild(s);
    }
  }

  function init() {
    CG.ui.hydrateIcons(document);
    CG.ui.initTheme();
    buildFx();
    refreshBadge();
    $('#helpBtn').addEventListener('click', CG.ui.help);
    global.addEventListener('hashchange', navigate);
    global.addEventListener('resize', CG.util.debounce(() => moveIndicator(parseHash().name), 120));
    global.addEventListener('unhandledrejection', (e) => { console.error(e.reason); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => moveIndicator(parseHash().name));
    if (!location.hash) history.replaceState(null, '', '#/studio');
    navigate();
  }

  CG.app = { refreshBadge, navigate };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})(window);
