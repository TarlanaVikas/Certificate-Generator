/* Certificate Generator — certificate engine: themes, generative art, QR, certificate templates */
(function (global) {
  'use strict';
  const CG = global.CG;
  const { esc } = CG.util;
  const C = CG.util.color;

  const W = 1123; // A4 landscape at 96 dpi
  const H = 794;

  /* ----------------------------------------------------------------- options */
  const FONT_SETS = {
    classic: {
      label: 'Classic', sample: 'Aa',
      head: "'Playfair Display', Georgia, serif", name: "'Pinyon Script', 'Snell Roundhand', cursive", body: "'Cormorant Garamond', Georgia, serif",
      headWeight: 600, headTrack: '.16em', headCase: 'uppercase', titleSize: 34, courseSize: 31, nameSize: 92, nameWeight: 400, nameStyle: 'normal', bs: 1.14,
      loads: ["600 20px 'Playfair Display'", "400 20px 'Pinyon Script'", "500 20px 'Cormorant Garamond'", "600 20px 'Cormorant Garamond'"],
    },
    modern: {
      label: 'Modern', sample: 'Aa',
      head: "'Jost', 'Helvetica Neue', Arial, sans-serif", name: "'Playfair Display', Georgia, serif", body: "'Jost', 'Helvetica Neue', Arial, sans-serif",
      headWeight: 500, headTrack: '.26em', headCase: 'uppercase', titleSize: 30, courseSize: 28, nameSize: 70, nameWeight: 500, nameStyle: 'italic', bs: 0.92,
      loads: ["500 20px 'Jost'", "400 20px 'Jost'", "italic 500 20px 'Playfair Display'", "600 20px 'Playfair Display'"],
    },
    editorial: {
      label: 'Editorial', sample: 'Aa',
      head: "'Cormorant Garamond', Georgia, serif", name: "'Cormorant Garamond', Georgia, serif", body: "'Hanken Grotesk', 'Helvetica Neue', Arial, sans-serif",
      headWeight: 600, headTrack: '.02em', headCase: 'none', titleSize: 54, courseSize: 38, nameSize: 84, nameWeight: 500, nameStyle: 'italic', bs: 0.96,
      loads: ["600 20px 'Cormorant Garamond'", "italic 500 20px 'Cormorant Garamond'", "400 20px 'Hanken Grotesk'", "600 20px 'Hanken Grotesk'"],
    },
  };

  const PAPERS = {
    ivory: { label: 'Ivory', paper: '#fbf7ee', ink: '#2a2620', muted: '#6f675a' },
    white: { label: 'White', paper: '#ffffff', ink: '#211f1b', muted: '#6a655c' },
    graphite: { label: 'Graphite', paper: '#1c1a17', ink: '#f2ecdf', muted: '#a8a08f' },
  };

  const ACCENTS = [
    { id: '#b08a3e', label: 'Brass' },
    { id: '#9a6232', label: 'Bronze' },
    { id: '#2f6f5a', label: 'Patina' },
    { id: '#7b2d38', label: 'Garnet' },
    { id: '#3d3a35', label: 'Graphite' },
    { id: '#a8835f', label: 'Champagne' },
  ];

  const TEMPLATE_PALETTE = {
    heritage:  ['#1f4d3b', '#c5a36a', '#f1e5cb'],
    ledger:    ['#b44c36', '#153a5b', '#e9b95d'],
    noir:      ['#d8b566', '#557b89', '#1f2529'],
    guilloche: ['#7e3f59', '#3a7c78', '#d4ad63'],
    atelier:   ['#df6045', '#315a96', '#f0bd55'],
    gallery:   ['#765b8b', '#2f7d6d', '#cfaa62'],
    royal:     ['#4b2e83', '#b79b55', '#b84b50'],
    mosaic:    ['#e05a47', '#253f79', '#55a69a'],
    horizon:   ['#ef7d58', '#2f7e88', '#f2c76b'],
    memento:   ['#9d4e37', '#d4a75a', '#4e6a58'],
    summit:    ['#397c66', '#d6a64f', '#405b78'],
    orbit:     ['#58a6a6', '#db7d52', '#e6c76c'],
    ribbon:    ['#b23a48', '#3d6e8f', '#d7b55b'],
    linen:     ['#7a9c78', '#c9a95b', '#8b5f65'],
    prism:     ['#e86a4a', '#61a8ad', '#d0b04b'],
    laurel:    ['#5d7a4a', '#b08a3e', '#a44f48'],
    midnight:  ['#75a7ce', '#d86f55', '#d8bd70'],
    accord:    ['#2f5c62', '#c66f4b', '#d8b963'],
    copper:    ['#b85c3e', '#5a7d75', '#d6a65d'],
    signal:    ['#ef5a3c', '#2f72a6', '#6fbb82'],
    archive:   ['#9a6b46', '#3f6f72', '#b9a05d'],
    cascade:   ['#6a64a8', '#4ba2a2', '#e5a56c'],
    botanical: ['#577a56', '#b97c64', '#d6b66a'],
    beacon:    ['#e05d44', '#356d8d', '#f1c75b'],
    monogram:  ['#75528a', '#a66a45', '#cfb45c'],
    aurora:    ['#42a58a', '#7067b5', '#e9c66c'],
    tidal:     ['#286d8b', '#56aaa1', '#e6b760'],
    solstice:  ['#cf5947', '#e8b856', '#3e697b'],
    blueprint: ['#2d6eaa', '#f0be4f', '#df704e'],
    confetti:  ['#e65358', '#397bb1', '#efbd48'],
    deco:      ['#183b43', '#c59b4f', '#b95e4a'],
    expedition:['#a35b3d', '#466b59', '#d4ae68'],
    origami:   ['#db6149', '#357c83', '#e6bd52'],
    echo:      ['#7252a0', '#45a09a', '#e3a65b'],
    vivid:     ['#ed563f', '#2d6f9e', '#68a866'],
  };

  const TEMPLATES = [
    { id: 'heritage', name: 'Heritage', blurb: 'Framed corners, script name, central seal.', paper: 'ivory', layout: 'center' },
    { id: 'ledger', name: 'Ledger', blurb: 'Colour band with a clean left-aligned body.', paper: 'white', layout: 'side' },
    { id: 'noir', name: 'Noir', blurb: 'Graphite paper with fine metallic linework.', paper: 'graphite', layout: 'center' },
    { id: 'guilloche', name: 'Guilloche', blurb: 'Banknote-style rosettes and wave borders.', paper: 'ivory', layout: 'center' },
    { id: 'atelier', name: 'Atelier', blurb: 'Bold type with geometric colour shapes.', paper: 'white', layout: 'geo' },
    { id: 'gallery', name: 'Gallery', blurb: 'Quiet, spacious, single hairline frame.', paper: 'white', layout: 'center' },
    { id: 'royal', name: 'Royal', blurb: 'Ornamental corners with a regal central medallion.', paper: 'ivory', layout: 'center' },
    { id: 'mosaic', name: 'Mosaic', blurb: 'Modern tiled shapes and confident typography.', paper: 'white', layout: 'geo' },
    { id: 'horizon', name: 'Horizon', blurb: 'Layered bands and an expansive editorial layout.', paper: 'white', layout: 'center' },
    { id: 'memento', name: 'Memento', blurb: 'A warm ribbon panel with a classic certificate body.', paper: 'ivory', layout: 'side' },
    { id: 'summit', name: 'Summit', blurb: 'A bold mountain motif for achievement awards.', paper: 'white', layout: 'geo' },
    { id: 'orbit', name: 'Orbit', blurb: 'Circular linework for science and technology.', paper: 'graphite', layout: 'center' },
    { id: 'ribbon', name: 'Ribbon', blurb: 'Layered ribbons and clean centred typography.', paper: 'ivory', layout: 'center' },
    { id: 'linen', name: 'Linen', blurb: 'A restrained woven frame with classic details.', paper: 'white', layout: 'center' },
    { id: 'prism', name: 'Prism', blurb: 'Angular shards with a contemporary layout.', paper: 'graphite', layout: 'geo' },
    { id: 'laurel', name: 'Laurel', blurb: 'Symmetrical leaves for honours and awards.', paper: 'ivory', layout: 'center' },
    { id: 'midnight', name: 'Midnight', blurb: 'Dark paper with crisp stars and fine rules.', paper: 'graphite', layout: 'center' },
    { id: 'accord', name: 'Accord', blurb: 'Balanced panels with a formal, architectural feel.', paper: 'white', layout: 'side' },
    { id: 'copper', name: 'Copper', blurb: 'Warm metallic accents with an industrial edge.', paper: 'ivory', layout: 'center' },
    { id: 'signal', name: 'Signal', blurb: 'Minimal signal bars and large modern type.', paper: 'white', layout: 'geo' },
    { id: 'archive', name: 'Archive', blurb: 'Archive labels and document-inspired divisions.', paper: 'ivory', layout: 'center' },
    { id: 'cascade', name: 'Cascade', blurb: 'Overlapping waves flowing across the page.', paper: 'white', layout: 'center' },
    { id: 'botanical', name: 'Botanical', blurb: 'Delicate leaves and soft, natural geometry.', paper: 'ivory', layout: 'center' },
    { id: 'beacon', name: 'Beacon', blurb: 'A bright central column with disciplined spacing.', paper: 'white', layout: 'center' },
    { id: 'monogram', name: 'Monogram', blurb: 'A personalised initial medallion and fine frame.', paper: 'ivory', layout: 'center' },
    { id: 'aurora', name: 'Aurora', blurb: 'Night-sky ribbons in emerald and violet.', paper: 'graphite', layout: 'center' },
    { id: 'tidal', name: 'Tidal', blurb: 'Coastal blues, layered waves and a sun disc.', paper: 'white', layout: 'center' },
    { id: 'solstice', name: 'Solstice', blurb: 'A warm sunset panel with a bright horizon.', paper: 'ivory', layout: 'side' },
    { id: 'blueprint', name: 'Blueprint', blurb: 'Technical grid lines with drafting marks.', paper: 'graphite', layout: 'center' },
    { id: 'confetti', name: 'Confetti', blurb: 'A joyful celebration of bright floating shapes.', paper: 'white', layout: 'geo' },
    { id: 'deco', name: 'Deco', blurb: 'Symmetric arches and jewel-toned ornament.', paper: 'graphite', layout: 'center' },
    { id: 'expedition', name: 'Expedition', blurb: 'Field-notebook styling with a stamped emblem.', paper: 'ivory', layout: 'side' },
    { id: 'origami', name: 'Origami', blurb: 'Folded-paper geometry in vivid layered colours.', paper: 'white', layout: 'geo' },
    { id: 'echo', name: 'Echo', blurb: 'Concentric rings with a bold central focal point.', paper: 'white', layout: 'center' },
    { id: 'vivid', name: 'Vivid', blurb: 'Colour-blocked modern design with energetic bars.', paper: 'white', layout: 'geo' },
  ];

  /* -------------------------------------------------------------- generative art */
  const uri = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  const f1 = (n) => Math.round(n * 10) / 10;

  function rosette(color, size) {
    const s = size || 600, c = s / 2;
    const layers = [
      { n: 60, rx: 0.48, ry: 0.17, w: 0.7 },
      { n: 48, rx: 0.36, ry: 0.13, w: 0.7 },
      { n: 36, rx: 0.25, ry: 0.09, w: 0.8 },
      { n: 24, rx: 0.14, ry: 0.05, w: 0.9 },
    ];
    let g = '';
    layers.forEach((L) => {
      for (let i = 0; i < L.n; i++) {
        g += `<ellipse cx="${c}" cy="${c}" rx="${f1(L.rx * s)}" ry="${f1(L.ry * s)}" transform="rotate(${f1((180 / L.n) * i)} ${c} ${c})" stroke-width="${L.w}"/>`;
      }
    });
    g += `<circle cx="${c}" cy="${c}" r="${f1(s * 0.495)}" stroke-width="1.2"/><circle cx="${c}" cy="${c}" r="${f1(s * 0.03)}" stroke-width="1"/>`;
    return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" fill="none" stroke="${color}">${g}</svg>`);
  }

  function waveStrip(color, width, height) {
    const mid = height / 2;
    let g = '';
    for (let k = 0; k < 7; k++) {
      const phase = (k / 7) * Math.PI * 2;
      let d = '';
      for (let x = 0; x <= width; x += 4) {
        const y = mid + Math.sin((x / width) * Math.PI * 2 * 22 + phase) * (height * 0.36);
        d += (x ? 'L' : 'M') + x + ' ' + f1(y);
      }
      g += `<path d="${d}"/>`;
    }
    return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" stroke="${color}" stroke-width=".75">${g}</svg>`);
  }

  function corner(color) {
    return uri(
      `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" fill="none" stroke="${color}" stroke-linecap="round">` +
      `<path d="M3 98V34Q3 3 34 3H98" stroke-width="2.4"/><path d="M13 98V42Q13 13 42 13H98" stroke-width="1"/>` +
      `<path d="M24 24Q24 40 40 40Q24 40 24 56Q24 40 8 40Q24 40 24 24Z" fill="${color}" stroke="none" opacity=".9"/>` +
      `<circle cx="3" cy="3" r="3.6" fill="${color}" stroke="none"/></svg>`
    );
  }

  function seal(accent, light, deep) {
    let pts = '';
    const n = 40;
    for (let i = 0; i < n * 2; i++) {
      const a = (Math.PI * i) / n - Math.PI / 2;
      const r = i % 2 ? 52 : 58;
      pts += `${f1(60 + r * Math.cos(a))},${f1(60 + r * Math.sin(a))} `;
    }
    let star = '';
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * i) / 5 - Math.PI / 2;
      const r = i % 2 ? 9.5 : 24;
      star += `${f1(60 + r * Math.cos(a))},${f1(60 + r * Math.sin(a))} `;
    }
    return uri(
      `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".5" stop-color="${accent}"/><stop offset="1" stop-color="${deep}"/></linearGradient></defs>` +
      `<polygon points="${pts}" fill="url(#g)"/><circle cx="60" cy="60" r="45" fill="none" stroke="${light}" stroke-opacity=".75" stroke-width="1.4"/>` +
      `<circle cx="60" cy="60" r="40" fill="none" stroke="${deep}" stroke-opacity=".55" stroke-width="1"/>` +
      `<polygon points="${star}" fill="${deep}" fill-opacity=".85"/><polygon points="${star}" fill="none" stroke="${light}" stroke-opacity=".8" stroke-width=".8" transform="translate(-.6 -.6)"/></svg>`
    );
  }

  /** QR code as a crisp SVG data URI (dark modules on a light tile). */
  function qrImage(text) {
    if (!global.qrcode) return '';
    const qr = global.qrcode(0, 'L');
    qr.addData(text, 'Byte');
    qr.make();
    const n = qr.getModuleCount(), q = 2, t = n + q * 2;
    let d = '';
    for (let y = 0; y < n; y++) {
      let x = 0;
      while (x < n) {
        if (!qr.isDark(y, x)) { x++; continue; }
        let run = 1;
        while (x + run < n && qr.isDark(y, x + run)) run++;
        d += `M${x + q} ${y + q}h${run}v1h-${run}z`;
        x += run;
      }
    }
    const px = t * 8; // explicit size: html2canvas mis-sizes SVG images that only declare a viewBox
    return uri(`<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${t} ${t}" shape-rendering="crispEdges"><rect width="${t}" height="${t}" fill="#fffdf8"/><path d="${d}" fill="#1c1a17"/></svg>`);
  }

  /* ------------------------------------------------------------------ themes */
  function resolveTheme(design) {
    const tpl = TEMPLATES.find((t) => t.id === design.template) || TEMPLATES[0];
    const paperKey = design.paper && design.paper !== 'auto' && PAPERS[design.paper] ? design.paper : tpl.paper;
    const P = PAPERS[paperKey];
    const dark = C.luminance(P.paper) < 0.3;
    const base = C.isHex(design.accent) ? design.accent : ACCENTS[0].id;
    const accent = C.ensureContrast(base, P.paper, dark ? 4.5 : 2.6);
    const accentDeep = dark ? C.mix(accent, '#ffffff', 0.18) : C.mix(accent, '#000000', 0.28);
    const light = C.mix(accent, '#ffffff', 0.45);
    const deep = C.mix(accent, '#000000', 0.38);
    const band = C.mix(base, '#000000', 0.2);
    const onBand = C.contrast('#ffffff', band) >= 3.6 ? '#ffffff' : '#1d1a15';
    const palette = TEMPLATE_PALETTE[tpl.id] || [accent, accentDeep, light];
    return { tpl, P, dark, accent, accentDeep, light, deep, band, onBand,
      primary: palette[0], secondary: palette[1], tertiary: palette[2] };
  }

  /* ------------------------------------------------------------ template markup */
  const initials = (org) => {
    const parts = String(org || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'CG';
    return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0]).toUpperCase();
  };

  const ghost = (on) => (on ? ' is-ghost' : '');
const brandMark = (m) => (m.logo ? `<img class="c-logo" src="${m.logo}" alt="" />` : `<span class="c-mono">${esc(initials(m.org))}</span>`);
const brand = (m) => {
  const blank = !m.org && !m.logo;
  return `<div class="c-brand${blank ? ' is-blank' : ''}${ghost(m.ghost && m.ghost.org)}">${blank ? '' : brandMark(m)}${m.org ? `<span class="c-org">${esc(m.org)}</span>` : ''}</div>`;
};

  const sigBlock = (s, gh) => {
    if (!s || (!s.name && !s.img)) return '<div class="c-sig is-empty"></div>';
    const mark = s.img ? `<img class="c-sigimg" src="${s.img}" alt="" />` : `<div class="c-sigtext">${esc(s.name)}</div>`;
    return `<div class="c-sig${ghost(gh)}"><div class="c-sigmark">${mark}</div><div class="c-sigline"></div>` +
      `<div class="c-signame">${esc(s.name || '')}</div>${s.role ? `<div class="c-sigrole">${esc(s.role)}</div>` : ''}</div>`;
  };

  const verifyBlock = (m, theme) => {
    const label = '<div class="c-idlabel">Certificate ID</div>';
    return `<div class="c-verify">${m.qr ? `<img class="c-qr" src="${m.qr}" alt="" />` : ''}${label}<div class="c-id">${esc(m.id)}</div></div>`;
  };

  const metaLine = (m) =>
    [m.type ? `<span class="c-type">${esc(m.type)}</span>` : '', m.date ? `<span class="c-date">${esc(m.date)}</span>` : ''].filter(Boolean).join('<i class="c-sep"></i>');

  function coreFields(m) {
    return {
      title: `<div class="c-titlebox"><h1 class="c-title" data-fit="w">${esc(m.title)}</h1></div>`,
      sub: m.subtitle ? `<p class="c-sub">${esc(m.subtitle)}</p>` : '',
      name: `<div class="c-namebox"><div class="c-name${ghost(m.ghost && m.ghost.name)}" data-fit="w">${esc(m.name)}</div></div>`,
      rule: '<div class="c-rule"></div>',
      mid: m.midline ? `<p class="c-mid">${esc(m.midline)}</p>` : '',
      course: `<div class="c-coursebox"><div class="c-course${ghost(m.ghost && m.ghost.event)}" data-fit="wh">${esc(m.event)}</div></div>`,
      meta: `<p class="c-meta">${metaLine(m)}</p>`,
      footer: m.footer ? `<p class="c-note">${esc(m.footer)}</p>` : '',
    };
  }

  function foot(m, theme) {
    const sealImg = m.design.seal ? `<img class="c-seal" src="${seal(theme.accent, theme.light, theme.deep)}" alt="" />` : '<div class="c-seal is-empty"></div>';
    return `<div class="c-foot foot-${esc(m.design.template)}">${sigBlock(m.sig1, m.ghost && m.ghost.sig1)}${sealImg}${sigBlock(m.sig2)}</div>`;
  }

  function deco(id, theme) {
    const a = theme.accent;
    const ros = (op, size, extra) => `<img class="watermark" style="opacity:${op};${extra || ''}" src="${rosette(a, size || 600)}" alt="" />`;
    switch (id) {
      case 'heritage': {
        const cu = corner(a);
        return `<div class="deco"><div class="f1"></div><div class="f2"></div>${ros(0.09, 600)}` +
          ['tl', 'tr', 'bl', 'br'].map((c) => `<img class="corner ${c}" src="${cu}" alt="" />`).join('') + '</div>';
      }
      case 'noir':
        return `<div class="deco"><div class="f1"></div><div class="sheen"></div>${ros(0.13, 640)}` +
          ['tl', 'tr', 'bl', 'br'].map((c) => `<i class="brk ${c}"></i>`).join('') + '</div>';
      case 'guilloche': {
        const strip = waveStrip(a, W - 120, 44);
        const r = rosette(a, 420);
        return `<div class="deco"><div class="f1"></div><img class="strip top" src="${strip}" alt="" /><img class="strip bot" src="${strip}" alt="" />` +
          `${ros(0.1, 620)}<img class="ros tl" src="${r}" alt="" /><img class="ros tr" src="${r}" alt="" /><img class="ros bl" src="${r}" alt="" /><img class="ros br" src="${r}" alt="" /></div>`;
      }
      case 'gallery':
        return `<div class="deco"><div class="f1"></div><i class="dot"></i></div>`;
      case 'atelier':
        return `<div class="deco"><div class="q"></div><div class="c1"></div><div class="c2"></div><div class="c3"></div><div class="ring"></div></div>`;
      case 'royal': {
        const cu = corner(a);
        return `<div class="deco"><div class="outer"></div><div class="inner"></div><div class="medallion"></div>${ros(0.11, 520)}`
          + ['tl', 'tr', 'bl', 'br'].map((c) => `<img class="royal-corner ${c}" src="${cu}" alt="" />`).join('') + '</div>';
      }
      case 'mosaic':
        return `<div class="deco"><div class="tile-a"></div><div class="tile-b"></div><div class="tile-c"></div><div class="tile-d"></div><div class="mosaic-ring"></div></div>`;
      case 'horizon':
        return `<div class="deco"><div class="horizon-top"></div><div class="horizon-bottom"></div><div class="horizon-line"></div><div class="horizon-dot"></div></div>`;
      case 'summit':
        return `<div class="deco"><div class="summit-a"></div><div class="summit-b"></div><div class="summit-sun"></div></div>`;
      case 'orbit':
        return `<div class="deco"><div class="orbit-a"></div><div class="orbit-b"></div><div class="orbit-c"></div><i class="orbit-dot dot-a"></i><i class="orbit-dot dot-b"></i></div>`;
      case 'ribbon':
        return `<div class="deco"><div class="ribbon-a"></div><div class="ribbon-b"></div><div class="ribbon-c"></div></div>`;
      case 'linen':
        return `<div class="deco"><div class="linen-frame"></div><div class="linen-lines"></div><i class="linen-dot"></i></div>`;
      case 'prism':
        return `<div class="deco"><div class="prism-a"></div><div class="prism-b"></div><div class="prism-c"></div><div class="prism-d"></div></div>`;
      case 'laurel':
        return `<div class="deco">${['left', 'right'].map((side) => `<div class="laurel ${side}"></div>`).join('')}</div>`;
      case 'midnight':
        return `<div class="deco"><div class="midnight-frame"></div><i class="star star-a"></i><i class="star star-b"></i><i class="star star-c"></i><i class="star star-d"></i></div>`;
      case 'accord':
        return `<div class="deco"><div class="accord-panel"></div><div class="accord-rule"></div></div>`;
      case 'copper':
        return `<div class="deco"><div class="copper-line-a"></div><div class="copper-line-b"></div><div class="copper-block"></div></div>`;
      case 'signal':
        return `<div class="deco"><div class="signal-a"></div><div class="signal-b"></div><div class="signal-c"></div><div class="signal-d"></div></div>`;
      case 'archive':
        return `<div class="deco"><div class="archive-frame"></div><div class="archive-label">AWARD RECORD</div><div class="archive-index">NO. 001</div></div>`;
      case 'cascade':
        return `<div class="deco"><div class="cascade-a"></div><div class="cascade-b"></div><div class="cascade-c"></div></div>`;
      case 'botanical':
        return `<div class="deco"><div class="leaf leaf-a"></div><div class="leaf leaf-b"></div><div class="leaf leaf-c"></div><div class="leaf leaf-d"></div></div>`;
      case 'beacon':
        return `<div class="deco"><div class="beacon-column"></div><div class="beacon-top"></div><div class="beacon-bottom"></div></div>`;
      case 'monogram':
        return `<div class="deco"><div class="monogram-frame"></div><div class="monogram-mark"></div></div>`;
      case 'aurora':
        return `<div class="deco"><div class="aurora-glow"></div><div class="aurora-wave wave-a"></div><div class="aurora-wave wave-b"></div><div class="aurora-wave wave-c"></div><i class="aurora-star star-a"></i><i class="aurora-star star-b"></i><i class="aurora-star star-c"></i></div>`;
      case 'tidal':
        return `<div class="deco"><div class="tidal-sun"></div><div class="tidal-wave wave-a"></div><div class="tidal-wave wave-b"></div><div class="tidal-wave wave-c"></div></div>`;
      case 'solstice':
        return `<div class="deco"><div class="solstice-sun"></div><div class="solstice-horizon"></div><div class="solstice-ray ray-a"></div><div class="solstice-ray ray-b"></div></div>`;
      case 'blueprint':
        return `<div class="deco"><div class="blueprint-grid"></div><i class="blueprint-mark mark-a"></i><i class="blueprint-mark mark-b"></i><i class="blueprint-mark mark-c"></i></div>`;
      case 'confetti':
        return `<div class="deco"><i class="confetti-shape shape-a"></i><i class="confetti-shape shape-b"></i><i class="confetti-shape shape-c"></i><i class="confetti-shape shape-d"></i><i class="confetti-shape shape-e"></i><i class="confetti-shape shape-f"></i><i class="confetti-shape shape-g"></i></div>`;
      case 'deco':
        return `<div class="deco"><div class="deco-arch arch-outer"></div><div class="deco-arch arch-inner"></div><div class="deco-sun"></div><div class="deco-base"></div><i class="deco-diamond"></i></div>`;
      case 'expedition':
        return `<div class="deco"><div class="expedition-stamp"></div><div class="expedition-route"></div><i class="expedition-pin pin-a"></i><i class="expedition-pin pin-b"></i></div>`;
      case 'origami':
        return `<div class="deco"><div class="origami-fold fold-a"></div><div class="origami-fold fold-b"></div><div class="origami-fold fold-c"></div><div class="origami-fold fold-d"></div></div>`;
      case 'echo':
        return `<div class="deco"><div class="echo-ring ring-a"></div><div class="echo-ring ring-b"></div><div class="echo-ring ring-c"></div><div class="echo-ring ring-d"></div><div class="echo-core"></div></div>`;
      case 'vivid':
        return `<div class="deco"><div class="vivid-bar bar-a"></div><div class="vivid-bar bar-b"></div><div class="vivid-bar bar-c"></div><div class="vivid-disc"></div><div class="vivid-square"></div></div>`;
      default:
        return '';
    }
  }

  function render(m) {
    const theme = resolveTheme(m.design);
    const fs = FONT_SETS[m.design.fontset] || FONT_SETS.classic;
    const tplId = theme.tpl.id;
    const F = coreFields(m);

    const vars = [
      `--paper:${theme.P.paper}`, `--ink:${theme.P.ink}`, `--muted:${theme.P.muted}`,
      `--accent:${theme.accent}`, `--accent-deep:${theme.accentDeep}`, `--accent-soft:${C.rgba(theme.accent, 0.16)}`, `--accent-line:${C.rgba(theme.accent, 0.5)}`,
      `--hair:${C.rgba(theme.P.ink, 0.16)}`, `--band:${theme.band}`, `--on-band:${theme.onBand}`,
      `--primary:${theme.primary}`, `--secondary:${theme.secondary}`, `--tertiary:${theme.tertiary}`,
      `--f-head:${fs.head}`, `--f-name:${fs.name}`, `--f-body:${fs.body}`,
      `--head-weight:${fs.headWeight}`, `--head-track:${fs.headTrack}`, `--head-case:${fs.headCase}`,
      `--title-size:${fs.titleSize}px`, `--course-size:${fs.courseSize}px`, `--name-size:${fs.nameSize}px`, `--name-weight:${fs.nameWeight}`, `--name-style:${fs.nameStyle}`, `--bs:${fs.bs}`,
    ].join(';');

    const cls = `cert t-${tplId} fs-${m.design.fontset} ${theme.dark ? 'is-dark' : 'is-light'}`;
    const verify = verifyBlock(m, theme);
    let inner;

    if (theme.tpl.layout === 'side') {
      inner =
        deco(tplId, theme) +
        `<aside class="l-band"><div class="l-logo${ghost(m.ghost && m.ghost.org)}${!m.org && !m.logo ? ' is-blank' : ''}">${m.logo ? `<img class="c-logo" src="${m.logo}" alt="" />` : `<span class="c-mono">${esc(initials(m.org))}</span>`}</div>` +
        `<div class="l-org${ghost(m.ghost && m.ghost.org)}">${esc(m.org)}</div>` +
        `${m.design.seal ? `<img class="c-seal" src="${seal('#ffffff', '#ffffff', theme.onBand === '#ffffff' ? '#e9e1cf' : '#3a342a')}" alt="" />` : ''}` +
        `${verify}</aside>` +
        `<main class="l-main">${F.title}${F.sub}${F.name}${F.rule}${F.mid}${F.course}${F.meta}${F.footer}` +
        `<div class="c-foot foot-${tplId}">${sigBlock(m.sig1, m.ghost && m.ghost.sig1)}${sigBlock(m.sig2)}</div></main>`;
    } else if (theme.tpl.layout === 'geo') {
      inner =
        deco(tplId, theme) +
        `<div class="a-main">${brand(m)}` +
        `${F.title}${F.sub}${F.name}${F.rule}${F.mid}${F.course}${F.meta}${F.footer}` +
        `<div class="c-foot foot-${tplId}">${sigBlock(m.sig1, m.ghost && m.ghost.sig1)}${sigBlock(m.sig2)}</div></div>` +
        `${m.design.seal ? `<img class="c-seal" src="${seal(theme.accent, theme.light, theme.deep)}" alt="" />` : ''}${verify}`;
    } else {
      inner =
        deco(tplId, theme) +
        `<div class="c-body">${brand(m)}` +
        `${F.title}${F.sub}${F.name}${F.rule}${F.mid}${F.course}${F.meta}${F.footer}${foot(m, theme)}</div>${verify}`;
    }
    return `<div class="${cls}" data-template="${tplId}" style="${vars}">${inner}</div>`;
  }

  /* --------------------------------------------------------------- fit + fonts */
  /** Shrinks text so long names/titles never overflow their box. Call after the element is in the DOM. */
  function fitText(root) {
    root.querySelectorAll('[data-fit]').forEach((el) => {
      const box = el.parentElement;
      el.style.fontSize = '';
      const start = parseFloat((el.ownerDocument.defaultView || global).getComputedStyle(el).fontSize) || 20;
      let size = start;
      const min = start * 0.38;
      const over = () => {
        if (el.scrollWidth > box.clientWidth + 1) return true;
        return el.dataset.fit === 'wh' && el.offsetHeight > box.clientHeight + 1;
      };
      let guard = 0;
      while (over() && size > min && guard++ < 60) {
        size *= 0.95;
        el.style.fontSize = size.toFixed(2) + 'px';
      }
    });
  }

  const fontPromises = new WeakMap();
  /** Loads every face a typeface set needs in `doc` (defaults to the app document). */
  function preloadFonts(fontset, doc) {
    doc = doc || document;
    const fs = FONT_SETS[fontset] || FONT_SETS.classic;
    if (!doc.fonts || !doc.fonts.load) return Promise.resolve();
    let cache = fontPromises.get(doc);
    if (!cache) { cache = new Map(); fontPromises.set(doc, cache); }
    const key = fontset || 'classic';
    if (!cache.has(key)) {
      cache.set(key, Promise.all(fs.loads.map((f) => doc.fonts.load(f, 'AaÉžBb')).concat(doc.fonts.ready)).catch(() => {}));
    }
    return cache.get(key);
  }

  const imagesReady = (root) =>
    Promise.all(
      Array.from(root.querySelectorAll('img')).map((img) =>
        img.complete && img.naturalWidth ? Promise.resolve() : new Promise((res) => { img.onload = img.onerror = res; })
      )
    );

  CG.templates = {
    W, H, art: { rosette, seal, uri }, list: TEMPLATES, FONT_SETS, PAPERS, ACCENTS, render, fitText, preloadFonts, imagesReady, qrImage, resolveTheme,
    get: (id) => TEMPLATES.find((t) => t.id === id) || TEMPLATES[0],
  };
})(window);
