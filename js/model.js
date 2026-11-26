/* Certificate Generator — shared state and certificate model assembly */
(function (global) {
  'use strict';
  const CG = global.CG;

  const DEFAULTS = () => ({
    mode: 'single',
    tab: 'recipients',
    single: { name: '', event: '', type: 'Workshop', date: CG.util.todayIso() },
    content: {
      title: 'Certificate of Completion',
      subtitle: 'This certificate is proudly presented to',
      midline: 'for successfully completing',
      footer: '',
    },
    design: { template: 'heritage', accent: '#b08a3e', paper: 'auto', fontset: 'classic', seal: true, qr: true, dateFormat: 'long', quality: 'high' },
    issuer: { org: '', logo: '', sigName: '', sigRole: '', sigImg: '', sig2Name: '', sig2Role: '', sig2Img: '', prefix: 'CG', verifyBase: '' },
  });

  const str = (v, max, def) => (typeof v === 'string' ? v.slice(0, max) : def);
  const bool = (v, def) => (typeof v === 'boolean' ? v : def);
  const oneOf = (v, list, def) => (list.includes(v) ? v : def);
  const img = (v) => (typeof v === 'string' && /^data:image\/(png|jpeg|webp|svg\+xml)/.test(v) && v.length < 1.5e6 ? v : '');

  /** Merges a saved draft over the defaults, discarding anything malformed. */
  function sanitize(d) {
    const D = DEFAULTS();
    if (!d || typeof d !== 'object') return D;
    const s = d.single || {}, c = d.content || {}, g = d.design || {}, i = d.issuer || {};
    return {
      mode: oneOf(d.mode, ['single', 'bulk'], D.mode),
      tab: oneOf(d.tab, ['recipients', 'wording', 'design', 'issuer'], D.tab),
      single: { name: str(s.name, 80, ''), event: str(s.event, 120, ''), type: str(s.type, 40, D.single.type), date: str(s.date, 20, D.single.date) },
      content: { title: str(c.title, 70, D.content.title), subtitle: str(c.subtitle, 100, D.content.subtitle), midline: str(c.midline, 100, D.content.midline), footer: str(c.footer, 140, '') },
      design: {
        template: oneOf(g.template, CG.templates.list.map((t) => t.id), D.design.template),
        accent: CG.util.color.isHex(g.accent) ? g.accent : D.design.accent,
        paper: oneOf(g.paper, ['auto', 'ivory', 'white', 'graphite'], 'auto'),
        fontset: oneOf(g.fontset, Object.keys(CG.templates.FONT_SETS), 'classic'),
        seal: bool(g.seal, true), qr: bool(g.qr, true),
        dateFormat: oneOf(g.dateFormat, ['long', 'us', 'iso', 'raw'], 'long'),
        quality: oneOf(g.quality, ['standard', 'high'], 'high'),
      },
      issuer: {
        org: str(i.org, 70, ''), logo: img(i.logo), sigName: str(i.sigName, 50, ''), sigRole: str(i.sigRole, 60, ''), sigImg: img(i.sigImg),
        sig2Name: str(i.sig2Name, 50, ''), sig2Role: str(i.sig2Role, 60, ''), sig2Img: img(i.sig2Img),
        prefix: CG.verify.cleanPrefix(i.prefix), verifyBase: typeof i.verifyBase === 'string' ? i.verifyBase.slice(0, 300) : '',
      },
    };
  }

  const state = sanitize(CG.store.getDraft());
  Object.assign(state, { rows: [], rowIdx: 0, page: 0, pendingId: '', csvName: '' });

  const save = CG.util.debounce(() => {
    CG.store.setDraft({ mode: state.mode, tab: state.tab, single: state.single, content: state.content, design: state.design, issuer: state.issuer });
  }, 300);

  /* QR images are pure functions of the URL, so cache them. */
  const qrCache = new Map();
  function qrFor(url) {
    if (!qrCache.has(url)) {
      if (qrCache.size > 300) qrCache.clear();
      let img = '';
      try { img = CG.templates.qrImage(url); } catch (e) { img = ''; }
      qrCache.set(url, img);
    }
    return qrCache.get(url);
  }

  /** Final assembly: every field is already in its printed form. */
  function assemble(f) {
    const verifyUrl = CG.verify.buildUrl({ id: f.id, name: f.name, event: f.event, date: f.date, org: f.codeOrg != null ? f.codeOrg : f.org }, f.verifyBase);
    return {
      id: f.id, name: f.name, event: f.event, type: f.type, date: f.date,
      title: f.title, subtitle: f.subtitle, midline: f.midline, footer: f.footer,
      org: f.org, logo: f.logo, sig1: f.sig1, sig2: f.sig2, ghost: f.ghost || {},
      verifyUrl, qr: f.design.qr ? qrFor(verifyUrl) : '', design: f.design,
    };
  }

  /** Builds a model from the live editor state. `r` is { name, event, type, date, id }. */
  function buildModel(r, o) {
    o = o || {};
    const I = state.issuer, C = state.content;
    const ghost = {};
    let name = String(r.name || '').trim();
    let event = String(r.event || '').trim();
    if (o.ghost) {
      if (!name) { name = 'Recipient Name'; ghost.name = true; }
      if (!event) { event = 'Course or achievement title'; ghost.event = true; }
    }
    const realOrg = I.org.trim();
    let org = realOrg;
    if (o.ghost && !org && !I.logo) { org = 'Your Organisation'; ghost.org = true; }
    let sig1 = { name: I.sigName.trim(), role: I.sigRole.trim(), img: I.sigImg };
    if (o.ghost && !sig1.name && !sig1.img) { sig1 = { name: 'Signatory Name', role: 'Title or role', img: '' }; ghost.sig1 = true; }
    const sig2 = I.sig2Name.trim() || I.sig2Img ? { name: I.sig2Name.trim(), role: I.sig2Role.trim(), img: I.sig2Img } : null;
    return assemble({
      id: r.id || '', name, event, type: String(r.type || '').trim(), date: CG.util.formatDate(r.date, state.design.dateFormat),
      title: C.title.trim() || 'Certificate', subtitle: C.subtitle.trim(), midline: C.midline.trim(), footer: C.footer.trim(),
      org, codeOrg: realOrg, logo: I.logo, sig1, sig2, ghost, verifyBase: I.verifyBase, design: Object.assign({}, state.design),
    });
  }

  /** Snapshot stored in History so a certificate can be re-created exactly. */
  function makeRecord(m, batch) {
    const put = CG.store.putAsset;
    return {
      id: m.id, name: m.name, event: m.event, type: m.type, date: m.date, issuedAt: Date.now(), batch,
      design: { template: m.design.template, accent: m.design.accent, paper: m.design.paper, fontset: m.design.fontset, seal: m.design.seal, qr: m.design.qr },
      content: { title: m.title, subtitle: m.subtitle, midline: m.midline, footer: m.footer },
      issuer: { org: m.org, sigName: m.sig1.name, sigRole: m.sig1.role, sig2Name: m.sig2 ? m.sig2.name : '', sig2Role: m.sig2 ? m.sig2.role : '' },
      assets: { logo: put(m.logo), sig: put(m.sig1.img), sig2: put(m.sig2 ? m.sig2.img : '') },
      verifyBase: state.issuer.verifyBase,
    };
  }

  function modelFromRecord(rec) {
    const A = CG.store.getAsset;
    const I = rec.issuer || {}, as = rec.assets || {};
    const sig2 = I.sig2Name || as.sig2 ? { name: I.sig2Name || '', role: I.sig2Role || '', img: A(as.sig2) } : null;
    return assemble({
      id: rec.id, name: rec.name, event: rec.event, type: rec.type || '', date: rec.date,
      title: rec.content.title, subtitle: rec.content.subtitle, midline: rec.content.midline, footer: rec.content.footer,
      org: I.org || '', logo: A(as.logo), sig1: { name: I.sigName || '', role: I.sigRole || '', img: A(as.sig) }, sig2,
      verifyBase: rec.verifyBase || '', design: Object.assign({ dateFormat: 'long', quality: 'high' }, rec.design),
    });
  }

  CG.model = { state, save, buildModel, makeRecord, modelFromRecord, defaults: DEFAULTS, sanitize };
})(window);
