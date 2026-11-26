/* Certificate Generator — UI toolkit: icons, toasts, modals, progress, theme, certificate mounting */
(function (global) {
  'use strict';
  const CG = global.CG;
  const { $, $$, esc } = CG.util;

  /* ----------------------------------------------------------------- icons */
  function hydrateIcons(root) {
    $$('[data-icon]', root || document).forEach((el) => {
      el.innerHTML = el.dataset.size ? CG.icon(el.dataset.icon, +el.dataset.size) : CG.icon(el.dataset.icon);
      el.classList.add('i');
      el.removeAttribute('data-icon');
    });
  }

  /* ----------------------------------------------------------------- toasts */
  function toast(message, kind, ms) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = `toast ${kind || ''}`;
    const icon = { ok: 'check', bad: 'alert', warn: 'alert' }[kind] || 'info';
    el.innerHTML = `${CG.icon(icon, 18)}<span>${esc(message)}</span><button class="btn btn-quiet btn-icon btn-sm" type="button" aria-label="Dismiss">${CG.icon('x', 16)}</button>`;
    box.appendChild(el);
    const close = () => {
      if (!el.isConnected) return;
      el.classList.add('is-out');
      setTimeout(() => el.remove(), 300);
    };
    el.querySelector('button').addEventListener('click', close);
    setTimeout(close, ms || 4200);
    while (box.children.length > 3) box.firstChild.remove();
    return close;
  }

  /* ----------------------------------------------------------------- modals */
  const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

  function openModal(opts) {
    const root = $('#overlayRoot');
    const back = document.createElement('div');
    back.className = 'backdrop';
    back.innerHTML = `<div class="modal ${opts.size || ''}" role="dialog" aria-modal="true" ${opts.label ? `aria-label="${esc(opts.label)}"` : ''}>${opts.closable === false ? '' : `<button class="btn btn-quiet btn-icon modal-close" type="button" aria-label="Close" data-close>${CG.icon('x', 18)}</button>`}${opts.html}</div>`;
    const prev = document.activeElement;
    root.appendChild(back);
    const modal = back.firstElementChild;
    hydrateIcons(modal);
    document.body.style.overflow = 'hidden';
    let closed = false;
    const api = {
      el: modal,
      close(result) {
        if (closed) return;
        closed = true;
        document.removeEventListener('keydown', onKey, true);
        back.classList.add('is-closing');
        setTimeout(() => {
          back.remove();
          if (!$('#overlayRoot').children.length) document.body.style.overflow = '';
          if (prev && prev.focus && prev.isConnected) prev.focus();
          if (opts.onClose) opts.onClose(result);
        }, CG.util.reducedMotion() ? 0 : 200);
      },
    };
    function onKey(e) {
      if (!back.isConnected || back !== root.lastElementChild) return;
      if (e.key === 'Escape' && opts.closable !== false) { e.stopPropagation(); api.close(); }
      if (e.key === 'Tab') {
        const f = $$(FOCUSABLE, modal).filter((x) => x.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    document.addEventListener('keydown', onKey, true);
    back.addEventListener('mousedown', (e) => { if (e.target === back && opts.closable !== false) api.close(); });
    modal.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) api.close(); });
    setTimeout(() => {
      const target = $('[data-autofocus]', modal) || $$(FOCUSABLE, modal).find((x) => !x.classList.contains('modal-close')) || modal;
      if (target.focus) target.focus({ preventScroll: true });
    }, 30);
    return api;
  }

  function confirm(o) {
    return new Promise((resolve) => {
      let answer = false;
      const m = openModal({
        label: o.title,
        html: `<h2>${esc(o.title)}</h2><p>${esc(o.body || '')}</p>
          <div class="modal-actions"><button class="btn" type="button" data-close>${esc(o.cancelText || 'Cancel')}</button>
          <button class="btn ${o.danger ? 'btn-danger' : 'btn-primary'}" type="button" data-ok data-autofocus>${esc(o.confirmText || 'Confirm')}</button></div>`,
        onClose: () => resolve(answer),
      });
      m.el.querySelector('[data-ok]').addEventListener('click', () => { answer = true; m.close(); });
    });
  }

  /* --------------------------------------------------------------- progress */
  function progress(o) {
    const ctl = { cancelled: false };
    const R = 46, C = 2 * Math.PI * R;
    const m = openModal({
      closable: false,
      label: o.title,
      html: `<div class="progress-modal"><div class="ring" id="pmRing"><svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true">
          <circle class="trk" cx="52" cy="52" r="${R}" fill="none" stroke-width="6"/><circle class="bar" id="pmBar" cx="52" cy="52" r="${R}" fill="none" stroke-width="6" style="stroke-dasharray:${C};stroke-dashoffset:${C}"/></svg>
          <div class="pct num" id="pmPct">0%</div>
          <div class="done"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div></div>
        <h2 id="pmTitle">${esc(o.title)}</h2><p class="sub" id="pmSub" role="status">${esc(o.sub || '')}</p>
        <div class="modal-actions" style="justify-content:center" id="pmActions">${o.cancellable ? '<button class="btn" type="button" id="pmCancel">Cancel</button>' : ''}</div></div>`,
    });
    const $q = (s) => m.el.querySelector(s);
    const bar = $q('#pmBar'), pct = $q('#pmPct'), sub = $q('#pmSub'), ring = $q('#pmRing');
    const setPct = (p) => {
      bar.style.strokeDashoffset = String(C * (1 - Math.min(1, Math.max(0, p))));
      pct.textContent = Math.round(p * 100) + '%';
    };
    if (o.indeterminate) { setPct(0.18); }
    const cancel = $q('#pmCancel');
    if (cancel) cancel.addEventListener('click', () => { ctl.cancelled = true; cancel.disabled = true; sub.textContent = 'Stopping after the current certificate…'; });
    return Object.assign(ctl, {
      update(done, total, text) { setPct(done / total); if (text) sub.textContent = text; },
      text(t) { sub.textContent = t; },
      success(title, text, after) {
        $q('#pmTitle').textContent = title;
        sub.textContent = text || '';
        setPct(1);
        ring.classList.add('is-ok');
        $q('#pmActions').innerHTML = '<button class="btn btn-primary" type="button" id="pmDone" data-autofocus>Done</button>';
        $q('#pmDone').addEventListener('click', () => m.close());
        $q('#pmDone').focus();
        if (after) setTimeout(() => m.close(), after);
      },
      fail(title, text) {
        $q('#pmTitle').textContent = title;
        sub.textContent = text || '';
        ring.classList.add('is-bad');
        $q('#pmActions').innerHTML = '<button class="btn" type="button" id="pmDone">Close</button>';
        $q('#pmDone').addEventListener('click', () => m.close());
        $q('#pmDone').focus();
      },
      close: () => m.close(),
    });
  }

  /* ------------------------------------------------------------------ theme */
  function setTheme(t, animate) {
    const root = document.documentElement;
    if (animate && !CG.util.reducedMotion()) {
      root.classList.add('theme-anim');
      setTimeout(() => root.classList.remove('theme-anim'), 650);
    }
    root.setAttribute('data-theme', t);
    CG.store.setTheme(t);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'light' ? '#f1f0ec' : '#14120f');
    const btn = $('#themeToggle');
    if (btn) {
      btn.setAttribute('aria-checked', t === 'light' ? 'true' : 'false');
      btn.setAttribute('aria-label', t === 'light' ? 'Switch to dark mode' : 'Switch to light mode');
    }
  }
  function initTheme() {
    const cur = document.documentElement.getAttribute('data-theme') || 'dark';
    setTheme(cur, false);
    $('#themeToggle').addEventListener('click', () => {
      setTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light', true);
    });
  }

  /* -------------------------------------------------- certificate mounting */
  const ro = 'ResizeObserver' in global ? new ResizeObserver((entries) => entries.forEach((e) => applyScale(e.target))) : null;
  function applyScale(frame) {
    if (!frame.isConnected) { if (ro) ro.unobserve(frame); return; }
    const s = frame.clientWidth / CG.templates.W;
    const el = frame.querySelector('.cert-scale');
    if (el && s > 0) el.style.transform = `scale(${s})`;
  }

  /**
   * Draws a certificate model into a .cert-frame element and keeps it scaled to the frame width.
   * Text fitting runs once immediately and again when the fonts are ready.
   */
  function mountCert(frame, model, o) {
    o = o || {};
    let scale = frame.querySelector('.cert-scale');
    if (!scale) {
      scale = document.createElement('div');
      scale.className = 'cert-scale';
      frame.prepend(scale);
      if (ro) ro.observe(frame);
    }
    const token = (frame._tok = (frame._tok || 0) + 1);
    scale.innerHTML = CG.templates.render(model);
    if (o.animate) {
      scale.classList.remove('is-swapping');
      void scale.offsetWidth;
      scale.classList.add('is-swapping');
    }
    applyScale(frame);
    CG.templates.fitText(scale);
    const skel = frame.querySelector('.cert-skel');
    CG.templates.preloadFonts(model.design.fontset).then(() => CG.templates.imagesReady(scale)).then(() => {
      if (frame._tok !== token) return;
      CG.templates.fitText(scale);
      if (skel) skel.classList.add('is-done');
    });
    return scale;
  }

  /* ------------------------------------------------------------ image input */
  const IMG_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
  function readAsDataUrl(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = () => rej(new Error('Could not read that file.'));
      r.readAsDataURL(file);
    });
  }
  /** Validates and downsizes an uploaded image so it stays crisp in print but light in storage. */
  async function loadImage(file, maxW, maxH) {
    if (!IMG_TYPES.includes(file.type)) throw new Error('Use a PNG, JPEG, WebP or SVG image.');
    if (file.size > 4 * 1024 * 1024) throw new Error('That image is larger than 4 MB. Choose a smaller one.');
    const url = await readAsDataUrl(file);
    if (file.type === 'image/svg+xml') {
      if (file.size > 400 * 1024) throw new Error('That SVG is larger than 400 KB. Export it as PNG instead.');
      return url;
    }
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = () => rej(new Error('That file could not be opened as an image.'));
      i.src = url;
    });
    const k = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);
    if (k === 1 && file.size < 220 * 1024) return url;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const ctx = c.getContext('2d');
    const keepAlpha = file.type !== 'image/jpeg';
    if (!keepAlpha) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return keepAlpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.92);
  }

  /* ------------------------------------------------------------------- help */
  function help() {
    openModal({
      label: 'How it works',
      html: `<h2>How Certificate Generator works</h2><p>Everything runs in your browser. Nothing you enter or upload is sent to a server.</p>
        <ul class="guide">
          <li><div class="gi">${CG.icon('users', 18)}</div><div><strong>Add recipients</strong><span>Type one name, or import a CSV to issue many certificates at once.</span></div></li>
          <li><div class="gi">${CG.icon('sliders', 18)}</div><div><strong>Shape the design</strong><span>Pick a template, colours, typeface and wording. The preview updates as you type.</span></div></li>
          <li><div class="gi">${CG.icon('download', 18)}</div><div><strong>Download</strong><span>Get a print-quality PDF, or a ZIP of PDFs for a whole batch. Every certificate gets a unique ID and QR code.</span></div></li>
          <li><div class="gi">${CG.icon('shield', 18)}</div><div><strong>Verify later</strong><span>Scanning the QR code opens the Verify page, which checks the certificate details against their built-in integrity code.</span></div></li>
        </ul><div class="modal-actions"><button class="btn btn-primary" type="button" data-close data-autofocus>Got it</button></div>`,
    });
  }

  CG.ui = { hydrateIcons, toast, openModal, confirm, progress, initTheme, setTheme, mountCert, applyScale, loadImage, help };
})(window);
