/* Certificate Generator — core: utilities, icons, storage, identifiers, verification */
(function (global) {
  'use strict';
  const CG = (global.CG = global.CG || {});

  /* ------------------------------------------------------------------ utils */
  const esc = (s) =>
    String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const debounce = (fn, ms) => {
    let t;
    return function (...a) {
      clearTimeout(t);
      t = setTimeout(() => fn.apply(this, a), ms);
    };
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const reducedMotion = () => global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const slug = (s, fallback) =>
    String(s || '')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || fallback || 'certificate';

  const download = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0;left:-9999px';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      return ok;
    }
  };

  /* ------------------------------------------------------------------ dates */
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function mkDate(y, m, d) {
    if (m < 1 || m > 12 || d < 1 || d > 31) return null;
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? dt : null;
  }

  function parseDate(str) {
    const s = String(str || '').trim();
    if (!s) return null;
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (m) return mkDate(+m[1], +m[2], +m[3]);
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (m) {
      const a = +m[1], b = +m[2];
      // Day-first (the format used by the bundled sample); fall back to month-first when unambiguous.
      return b > 12 && a <= 12 ? mkDate(+m[3], a, b) : mkDate(+m[3], b, a);
    }
    return null;
  }

  function formatDate(str, mode) {
    const d = parseDate(str);
    if (!d || mode === 'raw') return String(str || '').trim();
    const y = d.getFullYear(), mo = d.getMonth(), day = d.getDate();
    if (mode === 'us') return `${MONTHS[mo]} ${day}, ${y}`;
    if (mode === 'iso') return `${y}-${String(mo + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return `${day} ${MONTHS[mo]} ${y}`;
  }

  const todayIso = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  /* ----------------------------------------------------------------- colour */
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const isHex = (s) => /^#[0-9a-f]{6}$/i.test(String(s || '').trim());

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const rgbToHex = (r, g, b) =>
    '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  function mix(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  }
  function luminance(hex) {
    const c = hexToRgb(hex).map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  const rgba = (hex, a) => {
    const c = hexToRgb(hex);
    return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  };
  /** Nudge `color` towards white/black until it reaches `min` contrast against `bg`. */
  function ensureContrast(color, bg, min) {
    const target = luminance(bg) < 0.4 ? '#ffffff' : '#000000';
    let c = color;
    for (let i = 0; i < 20 && contrast(c, bg) < min; i++) c = mix(c, target, 0.1);
    return c;
  }

  CG.util = {
    esc, $, $$, debounce, sleep, nextFrame, reducedMotion, slug, download, copyText,
    parseDate, formatDate, todayIso, MONTHS,
    color: { isHex, hexToRgb, rgbToHex, mix, luminance, contrast, rgba, ensureContrast, clamp },
  };

  /* ------------------------------------------------------------------ icons */
  const P = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    download: '<path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    upload: '<path d="M12 15V3m0 0L8 7m4-4l4 4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    chevL: '<path d="M15 6l-6 6 6 6"/>',
    chevR: '<path d="M9 6l6 6-6 6"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
    shieldX: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9.5 9.5l5 5M14.5 9.5l-5 5"/>',
    pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    sliders: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.2"/><circle cx="8" cy="17" r="2.2"/>',
    building: '<path d="M4 21V5l8-2 8 2v16M9 9h2M13 9h2M9 13h2M13 13h2M10 21v-4h4v4"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3 3-5 6-5s6 2 6 5M16 5.2a3 3 0 0 1 0 5.6M18 15.2c2 .6 3 2.3 3 4.8"/>',
    user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.5 3.5-6 7-6s7 2.5 7 6"/>',
    file: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',
    archive: '<path d="M3 5h18v4H3zM5 9v10h14V9M10 13h4"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M21 16l-5-5-9 9"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14-4L4 9M4 5v4h4M4 13a8 8 0 0 0 14 4l2-2M20 19v-4h-4"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14L7 22l5-3 5 3-1.5-8"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>',
    filter: '<path d="M4 5h16l-6 7v6l-4 2v-8z"/>',
    scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 12h8"/>',
  };
  CG.icon = (name, size) =>
    `<svg class="ic" width="${size || 18}" height="${size || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name] || ''}</svg>`;

  /* ---------------------------------------------------------------- storage */
  const LS = {
    get(key, def) {
      try {
        const v = localStorage.getItem(key);
        return v == null ? def : JSON.parse(v);
      } catch (e) { return def; }
    },
    set(key, val) {
      try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
    },
    getRaw(key) { try { return localStorage.getItem(key); } catch (e) { return null; } },
    setRaw(key, val) { try { localStorage.setItem(key, val); return true; } catch (e) { return false; } },
  };

  let historyCache = null;
  let assetCache = null;
  const loadHistory = () => (historyCache = historyCache || LS.get('cg.history.v1', []));
  const loadAssets = () => (assetCache = assetCache || LS.get('cg.assets.v1', {}));

  const hashStr = (s) => {
    // FNV-1a, two passes with different seeds -> compact content key for de-duplicating images
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < s.length; i++) {
      h1 = Math.imul(h1 ^ s.charCodeAt(i), 16777619) >>> 0;
      h2 = Math.imul(h2 + s.charCodeAt(i), 2246822519) >>> 0;
    }
    return h1.toString(36) + h2.toString(36) + s.length.toString(36);
  };

  CG.store = {
    getTheme: () => LS.getRaw('cg.theme'),
    setTheme: (t) => LS.setRaw('cg.theme', t),
    getDraft: () => LS.get('cg.draft.v1', null),
    setDraft: (d) => LS.set('cg.draft.v1', d),

    history: () => loadHistory().slice(),
    findRecord: (id) => loadHistory().find((r) => r.id === id) || null,
    hasId: (id) => loadHistory().some((r) => r.id === id),
    /** Adds records (newest first). Returns false if the browser refused to store them. */
    addRecords(recs) {
      const next = recs.concat(loadHistory().filter((r) => !recs.some((n) => n.id === r.id)));
      if (!LS.set('cg.history.v1', next)) return false;
      historyCache = next;
      return true;
    },
    removeRecords(ids) {
      const set = new Set(ids);
      const next = loadHistory().filter((r) => !set.has(r.id));
      LS.set('cg.history.v1', next);
      historyCache = next;
      this.pruneAssets();
    },
    clearHistory() {
      LS.set('cg.history.v1', []);
      historyCache = [];
      this.pruneAssets();
    },
    putAsset(dataUrl) {
      if (!dataUrl) return '';
      const key = 'a' + hashStr(dataUrl);
      const assets = loadAssets();
      if (!assets[key]) {
        assets[key] = dataUrl;
        if (!LS.set('cg.assets.v1', assets)) { delete assets[key]; return dataUrl; }
      }
      return key;
    },
    getAsset(ref) {
      if (!ref) return '';
      if (ref.startsWith('data:')) return ref;
      return loadAssets()[ref] || '';
    },
    pruneAssets() {
      const used = new Set();
      loadHistory().forEach((r) => Object.values(r.assets || {}).forEach((k) => k && used.add(k)));
      const assets = loadAssets();
      let changed = false;
      Object.keys(assets).forEach((k) => { if (!used.has(k)) { delete assets[k]; changed = true; } });
      if (changed) LS.set('cg.assets.v1', assets);
    },
  };

  /* ----------------------------------------------------------------- SHA-256 */
  const sha = (function () {
    const primes = [];
    for (let n = 2; primes.length < 64; n++) {
      let ok = true;
      for (let i = 0; i < primes.length && primes[i] * primes[i] <= n; i++) if (n % primes[i] === 0) { ok = false; break; }
      if (ok) primes.push(n);
    }
    const frac = (x) => ((x - Math.floor(x)) * 4294967296) >>> 0;
    const K = primes.map((p) => frac(Math.cbrt(p)));
    const H0 = primes.slice(0, 8).map((p) => frac(Math.sqrt(p)));
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    return function sha256Hex(str) {
      const bytes = new TextEncoder().encode(str);
      const bitLen = bytes.length * 8;
      const padded = new Uint8Array((((bytes.length + 9 + 63) >> 6) << 6));
      padded.set(bytes);
      padded[bytes.length] = 0x80;
      const dv = new DataView(padded.buffer);
      dv.setUint32(padded.length - 8, Math.floor(bitLen / 4294967296));
      dv.setUint32(padded.length - 4, bitLen >>> 0);
      const H = H0.slice();
      const w = new Uint32Array(64);
      for (let off = 0; off < padded.length; off += 64) {
        for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
        for (let i = 16; i < 64; i++) {
          const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
          const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }
        let [a, b, c, d, e, f, g, h] = H;
        for (let i = 0; i < 64; i++) {
          const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
          const ch = (e & f) ^ (~e & g);
          const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
          const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
          const maj = (a & b) ^ (a & c) ^ (b & c);
          const t2 = (S0 + maj) >>> 0;
          h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
        }
        H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
        H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
      }
      return H.map((x) => x.toString(16).padStart(8, '0')).join('');
    };
  })();

  /* ------------------------------------------------- identifiers + verification */
  const ID_CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // no 0/O/1/I/L
  const cleanPrefix = (p) => String(p || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'CG';

  function newId(prefix, taken) {
    for (let tries = 0; tries < 50; tries++) {
      const buf = new Uint8Array(8);
      (global.crypto || global.msCrypto).getRandomValues(buf);
      const s = Array.from(buf, (b) => ID_CHARS[b % ID_CHARS.length]).join('');
      const id = `${cleanPrefix(prefix)}-${s.slice(0, 4)}-${s.slice(4)}`;
      if (!(taken && taken.has(id)) && !CG.store.hasId(id)) return id;
    }
    return `${cleanPrefix(prefix)}-${Date.now().toString(36).toUpperCase()}`;
  }

  const normField = (x) => String(x == null ? '' : x).trim().replace(/\s+/g, ' ');
  const canonical = (r) => ['CG1', r.id, r.name, r.event, r.date, r.org].map(normField).join('|');
  const checksum = (r) => sha(canonical(r)).slice(0, 12).toUpperCase();

  const b64urlEncode = (str) => {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const b64urlDecode = (s) => {
    const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad);
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  };

  function defaultBase() {
    return global.location.href.split('#')[0];
  }
  function resolveBase(custom) {
    const c = String(custom || '').trim().split('#')[0];
    if (!c) return defaultBase();
    return /^https?:\/\//i.test(c) ? c : defaultBase();
  }

  /** Fields written into the QR code. `date` is the displayed date, so it is checked exactly as printed. */
  function buildPayload(r) {
    return b64urlEncode(JSON.stringify({ v: 1, i: r.id, n: normField(r.name), e: normField(r.event), d: normField(r.date), o: normField(r.org), c: checksum(r) }));
  }
  function buildUrl(r, customBase) {
    return `${resolveBase(customBase)}#/verify?c=${buildPayload(r)}`;
  }
  /** Returns { data:{id,name,event,date,org,code}, valid } or throws on malformed input. */
  function parsePayload(str) {
    const j = JSON.parse(b64urlDecode(String(str).trim()));
    if (!j || j.v !== 1 || typeof j.i !== 'string' || typeof j.n !== 'string' || typeof j.c !== 'string') throw new Error('Unrecognised verification data');
    const data = { id: j.i, name: j.n, event: j.e || '', date: j.d || '', org: j.o || '', code: j.c };
    return { data, valid: checksum(data) === String(j.c).toUpperCase() };
  }

  CG.verify = { newId, cleanPrefix, checksum, canonical, buildPayload, buildUrl, parsePayload, resolveBase, sha256: sha };
})(window);
