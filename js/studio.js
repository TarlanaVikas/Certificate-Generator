/* Certificate Generator — Studio view */
(function (global) {
  'use strict';
  const CG = global.CG;
  const { $, $$, esc, debounce } = CG.util;
  const S = CG.model.state;
  const T = CG.templates;
  CG.views = CG.views || {};

  const PAGE_SIZE = 20;
  const TABS = [
    { id: 'recipients', label: 'Recipients', icon: 'users' },
    { id: 'wording', label: 'Wording', icon: 'pen' },
    { id: 'design', label: 'Design', icon: 'sliders' },
    { id: 'issuer', label: 'Issuer', icon: 'building' },
  ];
  const PRESETS = [
    { k: 'Completion', title: 'Certificate of Completion', mid: 'for successfully completing' },
    { k: 'Achievement', title: 'Certificate of Achievement', mid: 'for outstanding achievement in' },
    { k: 'Appreciation', title: 'Certificate of Appreciation', mid: 'in appreciation of valuable contribution to' },
    { k: 'Participation', title: 'Certificate of Participation', mid: 'for actively participating in' },
    { k: 'Excellence', title: 'Certificate of Excellence', mid: 'for demonstrating excellence in' },
  ];
  const TYPE_SUGGEST = ['Workshop', 'Training', 'Course', 'Webinar', 'Conference', 'Seminar', 'Bootcamp', 'Hackathon', 'Program'];

  let root = null;
  let touched = new Set();
  let busy = false;
  let rowStats = { total: 0, ok: 0, bad: 0, dup: 0 };

  /* ------------------------------------------------------------ path helpers */
  const getPath = (p) => p.split('.').reduce((o, k) => (o == null ? o : o[k]), S);
  const setPath = (p, v) => {
    const parts = p.split('.');
    const last = parts.pop();
    parts.reduce((o, k) => o[k], S)[last] = v;
  };

  /* ------------------------------------------------------------- id handling */
  const ID_OK = /^[A-Z0-9][A-Z0-9-]{3,31}$/;
  function ensurePendingId() {
    if (!S.pendingId) S.pendingId = CG.verify.newId(S.issuer.prefix);
  }
  function assignRowIds(regenAll) {
    const taken = new Set();
    S.rows.forEach((r) => {
      const custom = r.cid && ID_OK.test(r.cid) && !taken.has(r.cid) && !CG.store.hasId(r.cid);
      if (custom) { r.id = r.cid; r.customId = true; taken.add(r.id); }
    });
    S.rows.forEach((r) => {
      if (r.customId) return;
      if (!r.id || regenAll) {
        r.id = CG.verify.newId(S.issuer.prefix, taken);
      }
      taken.add(r.id);
    });
  }

  function currentRecipient() {
    if (S.mode === 'single') {
      ensurePendingId();
      return { name: S.single.name, event: S.single.event, type: S.single.type, date: S.single.date, id: S.pendingId };
    }
    const r = S.rows[S.rowIdx];
    return r ? { name: r.name, event: r.event, type: r.type, date: r.date, id: r.id } : { name: '', event: '', type: '', date: '', id: CG.verify.newId(S.issuer.prefix) };
  }

  function validSingle() {
    const e = {};
    if (!S.single.name.trim()) e.name = "Enter the recipient's name.";
    if (!S.single.event.trim()) e.event = 'Enter the course or achievement.';
    return e;
  }

  /* ---------------------------------------------------------------- templates */
  function fieldHtml(label, path, o) {
    o = o || {};
    const id = 'f_' + path.replace(/\./g, '_');
    const val = getPath(path) || '';
    const counter = o.max ? `<span class="counter num" data-counter>${val.length}/${o.max}</span>` : '';
    const common = `id="${id}" class="${o.area ? 'textarea' : 'input'}" data-bind="${path}" ${o.max ? `maxlength="${o.max}"` : ''} ${o.placeholder ? `placeholder="${esc(o.placeholder)}"` : ''} ${o.list ? `list="${o.list}"` : ''} autocomplete="off"`;
    return `<div class="field" data-field="${path}"><label class="label" for="${id}">${esc(label)}${o.optional ? '<span class="opt">optional</span>' : ''}${counter}</label>
      <input ${common} type="${o.type || 'text'}" value="${esc(val)}" />
      <div class="field-msg"><span></span></div>${o.hint ? `<p class="hint">${o.hint}</p>` : ''}</div>`;
  }

  function imgFieldHtml(label, path, hint) {
    const v = getPath(path);
    return `<div class="field"><span class="label">${esc(label)}<span class="opt">optional</span></span>
      <div class="imgfield"><div class="prev ${v ? '' : 'is-blank'}" ${v ? `style="background-image:url('${esc(v)}')"` : ''}>${v ? '' : CG.icon('image', 20)}</div>
      <div class="meta">${v ? 'Image added' : 'No image yet'}<small>${esc(hint)}</small></div>
      <button class="btn btn-sm" type="button" data-pick="${path}">${CG.icon('upload', 15)}${v ? 'Replace' : 'Upload'}</button>
      ${v ? `<button class="btn btn-sm btn-quiet btn-icon" type="button" data-clear-img="${path}" aria-label="Remove image">${CG.icon('trash', 15)}</button>` : ''}
      <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-img="${path}" tabindex="-1" /></div></div>`;
  }

  const segHtml = (path, opts) =>
    `<div class="seg" role="group">${opts.map((o) => `<button type="button" class="seg-btn" data-set="${path}" data-value="${o.v}" aria-pressed="${getPath(path) === o.v}">${esc(o.l)}</button>`).join('')}</div>`;

  const switchHtml = (path, title, desc) =>
    `<div class="switch-row"><div><div class="sw-t">${esc(title)}</div><div class="sw-d">${esc(desc)}</div></div><button type="button" class="switch" role="switch" data-toggle="${path}" aria-checked="${!!getPath(path)}" aria-label="${esc(title)}"></button></div>`;

  function paneRecipients() {
    if (S.mode === 'single') {
      return `<datalist id="typeList">${TYPE_SUGGEST.map((t) => `<option value="${t}">`).join('')}</datalist>
        ${fieldHtml('Recipient name', 'single.name', { max: 80, placeholder: 'e.g. Amara Okonkwo' })}
        ${fieldHtml('Course or achievement', 'single.event', { max: 120, placeholder: 'e.g. Introduction to Data Visualisation' })}
        <div class="row">${fieldHtml('Type', 'single.type', { max: 40, list: 'typeList', optional: true, placeholder: 'Workshop' })}
        ${fieldHtml('Date', 'single.date', { type: 'date' })}</div>
        <div class="note">${CG.icon('info', 17)}<span>Need more than one? Switch to <b>Bulk from CSV</b> above to issue a whole batch at once.</span></div>`;
    }
    return paneBulk();
  }

  function paneBulk() {
    if (!S.rows.length) {
      return `<div class="dropzone" id="dropzone"><input type="file" id="csvInput" accept=".csv,text/csv,text/plain" aria-label="Choose a CSV file" />
        <div class="dz-icon">${CG.icon('upload', 22)}</div><strong>Drop a CSV file here, or click to browse</strong>
        <p>Columns: <b>name</b>, <b>event_name</b>, plus optional <b>date_of_event</b> and <b>event_type</b>.</p>
        <div class="dz-actions"><button class="btn btn-sm" type="button" id="dlTemplate">${CG.icon('download', 15)}Download template</button>
        <button class="btn btn-sm" type="button" id="useSample">${CG.icon('users', 15)}Try sample data</button></div></div>
        <div id="csvError"></div>`;
    }
    return `<div class="summary" id="rowSummary"></div>
      <div class="table-wrap"><table class="table"><thead><tr><th class="idx">#</th><th>Name</th><th>Course or event</th><th>Type</th><th>Date</th><th class="act"></th></tr></thead><tbody id="rowsBody"></tbody></table></div>
      <div class="pagination" id="pagination"></div>
      <div class="dz-actions" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn btn-sm" type="button" id="removeDups" hidden>${CG.icon('trash', 15)}Remove duplicates</button>
      <button class="btn btn-sm btn-quiet" type="button" id="clearRows">${CG.icon('refresh', 15)}Import a different file</button></div>`;
  }

  function paneWording() {
    return `<div class="group-title">Style</div>
      <div class="chips" role="group" aria-label="Certificate style">${PRESETS.map((p) => `<button class="chip" type="button" data-preset="${p.k}" aria-pressed="${S.content.title === p.title}">${p.k}</button>`).join('')}</div>
      <div class="group-title">Text</div>
      ${fieldHtml('Certificate title', 'content.title', { max: 70 })}
      ${fieldHtml('Line above the name', 'content.subtitle', { max: 100, optional: true })}
      ${fieldHtml('Line below the name', 'content.midline', { max: 100, optional: true })}
      ${fieldHtml('Footer note', 'content.footer', { max: 140, optional: true, placeholder: 'e.g. Awarded for 24 hours of instruction' })}`;
  }

  function paneDesign() {
    const accents = T.ACCENTS.map((a) => `<button type="button" class="swatch" style="--c:${a.id}" role="radio" aria-checked="${S.design.accent.toLowerCase() === a.id}" data-accent="${a.id}" aria-label="${a.label}" title="${a.label}"></button>`).join('');
    const isPreset = T.ACCENTS.some((a) => a.id === S.design.accent.toLowerCase());
    return `<div class="group-title">Template</div><div class="tpl-grid" id="tplGrid"></div>
      <div class="group-title">Colour</div>
      <div class="swatches" role="radiogroup" aria-label="Accent colour">${accents}
        <label class="swatch-custom ${isPreset ? '' : 'is-set'}" style="--c:${S.design.accent}" title="Custom colour">${CG.icon('plus', 16)}<input type="color" id="customAccent" value="${S.design.accent}" aria-label="Custom accent colour" /></label></div>
      <div class="group-title">Paper</div>${segHtml('design.paper', [{ v: 'auto', l: 'Template' }, { v: 'ivory', l: 'Ivory' }, { v: 'white', l: 'White' }, { v: 'graphite', l: 'Graphite' }])}
      <div class="group-title">Typeface</div>${segHtml('design.fontset', Object.keys(T.FONT_SETS).map((k) => ({ v: k, l: T.FONT_SETS[k].label })))}
      <div class="group-title">Details</div>
      <div class="field"><label class="label" for="dateFmt">Date style</label><select class="select" id="dateFmt" data-bind="design.dateFormat">
        ${[['long', fmtDateWith('long')], ['us', fmtDateWith('us')], ['iso', fmtDateWith('iso')], ['raw', 'Exactly as entered']].map(([v, l]) => `<option value="${v}" ${S.design.dateFormat === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
      ${switchHtml('design.seal', 'Embossed seal', 'A metallic seal beside the signatures')}
      ${switchHtml('design.qr', 'QR verification code', 'Lets anyone check the certificate details')}
      <div class="group-title">PDF quality</div>${segHtml('design.quality', [{ v: 'standard', l: 'Standard (smaller file)' }, { v: 'high', l: 'High (print)' }])}`;
  }
  const fmtDateWith = (mode) => CG.util.formatDate('2024-03-15', mode);

  function paneIssuer() {
    const isFile = location.protocol === 'file:';
    return `<div class="group-title">Organisation</div>
      ${fieldHtml('Organisation name', 'issuer.org', { max: 70, optional: true, placeholder: 'e.g. Northgate Academy' })}
      ${imgFieldHtml('Logo', 'issuer.logo', 'PNG, JPEG, WebP or SVG. Transparent PNG works best.')}
      <div class="group-title">Signatories</div>
      <div class="row">${fieldHtml('Signatory name', 'issuer.sigName', { max: 50, optional: true, placeholder: 'Helena Okafor' })}${fieldHtml('Title or role', 'issuer.sigRole', { max: 60, optional: true, placeholder: 'Program Director' })}</div>
      ${imgFieldHtml('Signature image', 'issuer.sigImg', 'Leave empty to use a handwritten-style signature.')}
      <div class="row">${fieldHtml('Second signatory', 'issuer.sig2Name', { max: 50, optional: true })}${fieldHtml('Title or role', 'issuer.sig2Role', { max: 60, optional: true })}</div>
      ${imgFieldHtml('Second signature image', 'issuer.sig2Img', 'Only shown when a second signatory is set.')}
      <div class="group-title">Identification</div>
      ${fieldHtml('Certificate ID prefix', 'issuer.prefix', { max: 6, hint: 'Letters and numbers only. IDs look like <b>CG-7K4M-Q9XD</b>.' })}
      ${fieldHtml('Verification page URL', 'issuer.verifyBase', { optional: true, placeholder: 'https://example.com/certificates/', hint: isFile
        ? 'You opened this app from a local file, so QR codes point to this computer. Enter the public address where you host the app to make them work on other devices.'
        : 'QR codes open this page. Leave empty to use the address you are using now.' })}`;
  }

  const PANES = { recipients: paneRecipients, wording: paneWording, design: paneDesign, issuer: paneIssuer };

  function shell() {
    return `<section class="studio" aria-label="Certificate studio">
      <div class="panel studio-panel">
        <div class="mode-bar">${segHtml('mode', [{ v: 'single', l: 'One recipient' }, { v: 'bulk', l: 'Bulk from CSV' }])}</div>
        <div class="tabs" role="tablist" aria-label="Editor sections">${TABS.map((t) => `<button class="tab" type="button" role="tab" id="tab_${t.id}" data-tab="${t.id}" aria-selected="${S.tab === t.id}" aria-controls="pane" tabindex="${S.tab === t.id ? 0 : -1}">${CG.icon(t.icon, 17)}<span class="tab-label">${t.label}</span></button>`).join('')}</div>
        <div class="tabpane" id="pane" role="tabpanel"></div>
      </div>
      <div class="stage">
        <div class="stage-bar"><div class="stage-title"><strong id="stTitle">Live preview</strong><span id="stSub"></span></div>
          <div class="pager" id="pager" hidden><button class="btn btn-icon btn-sm" type="button" id="prevRow" aria-label="Previous recipient">${CG.icon('chevL', 16)}</button><span class="pos num" id="pagerPos"></span><button class="btn btn-icon btn-sm" type="button" id="nextRow" aria-label="Next recipient">${CG.icon('chevR', 16)}</button></div></div>
        <div class="desk"><div class="cert-frame" id="previewFrame"><div class="cert-skel"></div></div></div>
        <div class="stage-actions" id="stageActions"></div>
      </div></section>`;
  }

  /* ---------------------------------------------------------------- rendering */
  function renderPane() {
    const pane = $('#pane', root);
    pane.innerHTML = PANES[S.tab]();
    pane.style.animation = 'none'; void pane.offsetWidth; pane.style.animation = '';
    if (S.tab === 'recipients' && S.mode === 'bulk' && S.rows.length) renderRows();
    if (S.tab === 'design') renderTemplateGrid();
    showErrors();
  }

  function renderModeAndTabs() {
    $$('[data-set="mode"]', root).forEach((b) => b.setAttribute('aria-pressed', String(S.mode === b.dataset.value)));
    $$('.tab', root).forEach((b) => {
      const on = b.dataset.tab === S.tab;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }

  function renderTemplateGrid() {
    const grid = $('#tplGrid', root);
    if (!grid) return;
    const rec = currentRecipient();
    if (!grid.children.length) {
      grid.innerHTML = T.list.map((t) => `<button class="tpl" type="button" data-tpl="${t.id}" aria-pressed="${S.design.template === t.id}"><span class="thumb cert-frame"></span>
        <span class="tpl-name"><span>${t.name}<small>${esc(t.blurb)}</small></span><span class="tpl-check">${CG.icon('check', 12)}</span></span></button>`).join('');
    }
    $$('.tpl', grid).forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.tpl === S.design.template));
      const m = CG.model.buildModel(rec, { ghost: true });
      m.design = Object.assign({}, m.design, { template: b.dataset.tpl });
      CG.ui.mountCert($('.thumb', b), m);
    });
  }
  const refreshTemplateGrid = debounce(() => { if (S.tab === 'design' && root) renderTemplateGrid(); }, 90);

  function updatePreview(animate) {
    if (!root) return;
    const rec = currentRecipient();
    const model = CG.model.buildModel(rec, { ghost: true });
    CG.ui.mountCert($('#previewFrame', root), model, { animate });
    const tpl = T.get(S.design.template);
    const bulk = S.mode === 'bulk';
    $('#pager', root).hidden = !(bulk && S.rows.length > 1);
    if (bulk && S.rows.length) {
      $('#stTitle', root).textContent = S.rows[S.rowIdx] && S.rows[S.rowIdx].name ? S.rows[S.rowIdx].name : 'Unnamed recipient';
      $('#stSub', root).textContent = `Recipient ${S.rowIdx + 1} of ${S.rows.length}`;
      $('#pagerPos', root).textContent = `${S.rowIdx + 1} / ${S.rows.length}`;
    } else {
      $('#stTitle', root).textContent = 'Live preview';
      $('#stSub', root).textContent = `${tpl.name} template`;
    }
    renderActions();
  }

  function renderActions() {
    const box = $('#stageActions', root);
    const rec = currentRecipient();
    if (S.mode === 'single') {
      box.innerHTML = `<button class="btn btn-primary" type="button" id="dlOne">${CG.icon('download', 17)}Download PDF</button>
        <button class="btn" type="button" id="copyLink">${CG.icon('link', 16)}Copy verification link</button><span class="spacer"></span>
        <span class="stage-meta">Certificate ID <b class="num">${esc(rec.id)}</b></span>`;
    } else {
      const ready = S.rows.filter((r) => r.status !== 'bad').length;
      box.innerHTML = `<button class="btn btn-primary" type="button" id="dlAll" ${ready ? '' : 'disabled'}>${CG.icon('archive', 17)}Download all (${ready}) as ZIP</button>
        <button class="btn" type="button" id="dlRow" ${S.rows.length ? '' : 'disabled'}>${CG.icon('download', 16)}This PDF only</button><span class="spacer"></span>
        <span class="stage-meta">${S.rows.length ? `ID <b class="num">${esc(rec.id)}</b>` : 'Import a CSV to begin'}</span>`;
    }
  }

  function showErrors() {
    if (S.mode !== 'single' || S.tab !== 'recipients') return;
    const errs = validSingle();
    ['name', 'event'].forEach((k) => {
      const f = $(`[data-field="single.${k}"]`, root);
      if (!f) return;
      const bad = touched.has(k) && errs[k];
      f.classList.toggle('has-error', !!bad);
      $('.field-msg span', f).textContent = bad ? errs[k] : '';
      $('input', f).setAttribute('aria-invalid', bad ? 'true' : 'false');
    });
  }

  /* ------------------------------------------------------------- bulk table */
  function summaryHtml() {
    const parts = [`<span class="pill ok">${CG.icon('check', 13)}${rowStats.ok} ready</span>`];
    if (rowStats.dup) parts.push(`<span class="pill warn">${CG.icon('alert', 13)}${rowStats.dup} duplicate${rowStats.dup > 1 ? 's' : ''}</span>`);
    if (rowStats.bad) parts.push(`<span class="pill bad">${CG.icon('alert', 13)}${rowStats.bad} need${rowStats.bad > 1 ? '' : 's'} fixing</span>`);
    return parts.join('') + `<span>${esc(S.csvName || 'Imported data')}. Click a row number to preview it. Edit any cell to fix it.</span>`;
  }

  function statusCell(r) {
    if (r.status === 'ok') return `<span style="color:var(--ok)" title="Ready">${CG.icon('check', 16)}</span>`;
    return `<span style="color:var(${r.status === 'bad' ? '--bad' : '--warn'})" title="${esc(r.issues.join('. '))}">${CG.icon('alert', 16)}</span>`;
  }

  function revalidate() {
    rowStats = CG.csv.validateRows(S.rows);
    const sum = $('#rowSummary', root);
    if (sum) sum.innerHTML = summaryHtml();
    const dups = $('#removeDups', root);
    if (dups) dups.hidden = !rowStats.dup;
    $$('#rowsBody tr', root).forEach((tr) => {
      const r = S.rows.find((x) => String(x.key) === tr.dataset.key);
      if (!r) return;
      tr.classList.toggle('is-bad', r.status === 'bad');
      tr.classList.toggle('is-dup', r.status === 'dup');
      $('.st', tr).innerHTML = statusCell(r);
      $$('.cell', tr).forEach((c) => c.classList.toggle('invalid', r.status === 'bad' && !String(r[c.dataset.f]).trim() && (c.dataset.f === 'name' || c.dataset.f === 'event')));
    });
  }

  function renderRows() {
    rowStats = CG.csv.validateRows(S.rows);
    const pages = Math.max(1, Math.ceil(S.rows.length / PAGE_SIZE));
    S.page = Math.min(S.page, pages - 1);
    const start = S.page * PAGE_SIZE;
    $('#rowsBody', root).innerHTML = S.rows.slice(start, start + PAGE_SIZE).map((r, i) => `<tr data-key="${r.key}" class="${start + i === S.rowIdx ? 'is-current' : ''}">
      <td class="idx num" data-view-row="${start + i}" title="Preview this recipient">${start + i + 1}</td>
      <td><input class="cell" data-f="name" value="${esc(r.name)}" aria-label="Name, row ${start + i + 1}" maxlength="${CG.csv.MAX_NAME + 20}" /></td>
      <td><input class="cell" data-f="event" value="${esc(r.event)}" aria-label="Course or event, row ${start + i + 1}" maxlength="${CG.csv.MAX_EVENT + 20}" /></td>
      <td><input class="cell" data-f="type" value="${esc(r.type)}" aria-label="Type, row ${start + i + 1}" /></td>
      <td><input class="cell" data-f="date" value="${esc(r.date)}" aria-label="Date, row ${start + i + 1}" /></td>
      <td class="act"><span class="st"></span><button class="btn btn-quiet btn-icon btn-sm" type="button" data-del-row="${r.key}" aria-label="Remove row ${start + i + 1}">${CG.icon('x', 15)}</button></td></tr>`).join('');
    const pg = $('#pagination', root);
    pg.innerHTML = pages > 1
      ? `<span>Page ${S.page + 1} of ${pages}</span><span style="display:flex;gap:6px"><button class="btn btn-sm btn-icon" type="button" data-page="-1" ${S.page === 0 ? 'disabled' : ''} aria-label="Previous page">${CG.icon('chevL', 15)}</button><button class="btn btn-sm btn-icon" type="button" data-page="1" ${S.page >= pages - 1 ? 'disabled' : ''} aria-label="Next page">${CG.icon('chevR', 15)}</button></span>`
      : '';
    revalidate();
  }

  function setRowIdx(i, scrollPage) {
    if (!S.rows.length) return;
    S.rowIdx = Math.max(0, Math.min(S.rows.length - 1, i));
    if (scrollPage) {
      const p = Math.floor(S.rowIdx / PAGE_SIZE);
      if (p !== S.page) { S.page = p; if (S.tab === 'recipients') renderRows(); }
    }
    $$('#rowsBody tr', root).forEach((tr) => tr.classList.toggle('is-current', S.rows[S.rowIdx] && String(S.rows[S.rowIdx].key) === tr.dataset.key));
    updatePreview(false);
  }

  /* --------------------------------------------------------------- csv import */
  function showCsvError(msg) {
    const box = $('#csvError', root);
    if (box) box.innerHTML = msg ? `<div class="dz-error" role="alert">${CG.icon('alert', 18)}<span>${esc(msg)}</span></div>` : '';
  }

  async function importCsv(source, label) {
    try {
      const res = typeof source === 'string' ? await CG.csv.parseText(source, label) : await CG.csv.parseFile(source);
      S.rows = res.rows;
      S.csvName = label || (source && source.name) || 'Imported data';
      S.rowIdx = 0; S.page = 0;
      assignRowIds(true);
      CG.csv.validateRows(S.rows);
      CG.ui.toast(`Imported ${S.rows.length} recipient${S.rows.length > 1 ? 's' : ''}.`, 'ok');
      res.notes.forEach((n) => CG.ui.toast(n, 'warn', 6500));
      renderPane();
      updatePreview(true);
    } catch (e) {
      showCsvError(e.message);
    }
  }

  /* ----------------------------------------------------------------- exporting */
  async function guard(fn) {
    if (busy) return;
    busy = true;
    try { await fn(); } finally { busy = false; CG.pdf.release(); }
  }
  const refreshBadge = () => CG.app && CG.app.refreshBadge && CG.app.refreshBadge();

  function downloadOne(recipient, batch, afterSave) {
    return guard(async () => {
      const model = CG.model.buildModel(recipient, { ghost: false });
      const p = CG.ui.progress({ title: 'Creating your certificate', sub: 'Rendering at print quality…', indeterminate: true });
      try {
        const blob = await CG.pdf.toPdfBlob(model, S.design.quality);
        CG.util.download(blob, CG.pdf.fileName(model));
        const saved = CG.store.addRecords([CG.model.makeRecord(model, batch)]);
        refreshBadge();
        p.success('Certificate ready', saved ? 'Downloaded and saved to History.' : 'Downloaded. Your browser storage is full, so it was not added to History.', 0);
        if (afterSave) afterSave();
      } catch (e) {
        console.error(e);
        p.fail('Could not create the PDF', 'Something went wrong while rendering. Try again, or use the Standard quality setting. ' + (e && e.message ? `(${e.message})` : ''));
      }
    });
  }

  async function onDownloadSingle() {
    touched.add('name'); touched.add('event');
    const errs = validSingle();
    showErrors();
    if (errs.name || errs.event) {
      CG.ui.toast('Fill in the highlighted fields first.', 'warn');
      if (S.tab !== 'recipients') { S.tab = 'recipients'; renderModeAndTabs(); renderPane(); }
      const f = $(errs.name ? '#f_single_name' : '#f_single_event', root);
      if (f) f.focus();
      return;
    }
    await downloadOne(currentRecipient(), 'single', () => {
      S.pendingId = CG.verify.newId(S.issuer.prefix);
      updatePreview(false);
    });
  }

  async function onDownloadRow() {
    const r = S.rows[S.rowIdx];
    if (!r) return;
    if (r.status === 'bad') { CG.ui.toast('This row needs a name and a course before it can be downloaded.', 'warn'); return; }
    await downloadOne(currentRecipient(), 'bulk');
  }

  async function onDownloadAll() {
    const rows = S.rows.filter((r) => r.status !== 'bad');
    if (!rows.length) return;
    await guard(async () => {
      const skipped = S.rows.length - rows.length;
      const p = CG.ui.progress({ title: `Creating ${rows.length} certificate${rows.length > 1 ? 's' : ''}`, sub: 'Starting…', cancellable: true });
      try {
        const models = rows.map((r) => CG.model.buildModel({ name: r.name, event: r.event, type: r.type, date: r.date, id: r.id }, { ghost: false }));
        const blob = await CG.pdf.toZipBlob(models, S.design.quality, (d, t) => p.update(d, t, `Rendered ${d} of ${t}`), p);
        const d = new Date();
        CG.util.download(blob, `certificates-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}.zip`);
        const saved = CG.store.addRecords(models.map((m) => CG.model.makeRecord(m, 'bulk')).reverse());
        refreshBadge();
        p.success('Your certificates are ready', `${models.length} PDFs in one ZIP${skipped ? `. ${skipped} row${skipped > 1 ? 's were' : ' was'} skipped because of missing details` : ''}${saved ? '. Saved to History.' : '. History is full, so they were not saved.'}`);
      } catch (e) {
        if (e && e.message === 'cancelled') { p.close(); CG.ui.toast('Cancelled. Nothing was saved.', 'info'); return; }
        console.error(e);
        p.fail('Could not create the ZIP', 'Something went wrong while rendering. ' + (e && e.message ? `(${e.message})` : ''));
      }
    });
  }

  async function onCopyLink() {
    touched.add('name'); touched.add('event');
    const errs = validSingle();
    showErrors();
    if (errs.name || errs.event) { CG.ui.toast('Add a name and course first so the link matches your certificate.', 'warn'); return; }
    const url = CG.model.buildModel(currentRecipient(), { ghost: false }).verifyUrl;
    const ok = await CG.util.copyText(url);
    CG.ui.toast(ok ? 'Verification link copied.' : 'Could not copy automatically.', ok ? 'ok' : 'bad');
    if (ok && location.protocol === 'file:') CG.ui.toast('This link only works on this computer until you set a public URL in the Issuer tab.', 'warn', 6500);
  }

  /* ------------------------------------------------------------- event wiring */
  function onInput(e) {
    const t = e.target;
    if (t.matches('[data-bind]')) {
      const path = t.dataset.bind;
      let v = t.value;
      if (path === 'issuer.prefix') { const c = t.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); t.value = c; v = c || 'CG'; }
      setPath(path, v);
      const counter = t.closest('.field') && $('[data-counter]', t.closest('.field'));
      if (counter) counter.textContent = `${t.value.length}/${t.maxLength}`;
      if (path === 'single.name') touched.add('name');
      if (path === 'single.event') touched.add('event');
      CG.model.save();
      if (path === 'issuer.prefix') { S.pendingId = ''; assignRowIds(true); }
      showErrors();
      updatePreview(false);
      if (path.startsWith('design.')) refreshTemplateGrid();
      return;
    }
    if (t.matches('.cell')) {
      const tr = t.closest('tr');
      const r = S.rows.find((x) => String(x.key) === tr.dataset.key);
      if (!r) return;
      r[t.dataset.f] = t.value.replace(/\s+/g, ' ');
      revalidate();
      const idx = S.rows.indexOf(r);
      if (idx !== S.rowIdx) { S.rowIdx = idx; $$('#rowsBody tr', root).forEach((x) => x.classList.toggle('is-current', x === tr)); }
      updatePreview(false);
    }
  }

  function onChange(e) {
    const t = e.target;
    if (t.id === 'csvInput' && t.files[0]) { importCsv(t.files[0]); t.value = ''; }
    else if (t.id === 'customAccent') {
      S.design.accent = t.value; CG.model.save();
      $$('[data-accent]', root).forEach((b) => b.setAttribute('aria-checked', 'false'));
      t.closest('.swatch-custom').classList.add('is-set'); t.closest('.swatch-custom').style.setProperty('--c', t.value);
      updatePreview(false); refreshTemplateGrid();
    } else if (t.matches('[data-img]')) {
      const f = t.files[0];
      if (!f) return;
      const path = t.dataset.img;
      const isLogo = path === 'issuer.logo';
      CG.ui.loadImage(f, isLogo ? 700 : 600, isLogo ? 400 : 260).then((url) => {
        setPath(path, url); CG.model.save();
        renderPane(); updatePreview(false);
        CG.ui.toast('Image added.', 'ok', 2200);
      }).catch((err) => CG.ui.toast(err.message, 'bad', 6000));
      t.value = '';
    }
  }

  function onClick(e) {
    const t = e.target;
    const q = (sel) => t.closest(sel);
    let el;
    if ((el = q('[data-tab]'))) { S.tab = el.dataset.tab; CG.model.save(); renderModeAndTabs(); renderPane(); return; }
    if ((el = q('[data-set]'))) {
      const path = el.dataset.set, val = el.dataset.value;
      if (path === 'mode') {
        if (S.mode === val) return;
        S.mode = val; S.tab = 'recipients'; CG.model.save();
        renderModeAndTabs(); renderPane(); updatePreview(true); return;
      }
      setPath(path, val); CG.model.save();
      $$(`[data-set="${path}"]`, root).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === val)));
      updatePreview(path === 'design.fontset' || path === 'design.paper'); refreshTemplateGrid();
      return;
    }
    if ((el = q('[data-toggle]'))) {
      const path = el.dataset.toggle; setPath(path, !getPath(path)); CG.model.save();
      el.setAttribute('aria-checked', String(!!getPath(path))); updatePreview(false); refreshTemplateGrid(); return;
    }
    if ((el = q('[data-tpl]'))) {
      S.design.template = el.dataset.tpl; CG.model.save();
      $$('.tpl', root).forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
      updatePreview(true); return;
    }
    if ((el = q('[data-accent]'))) {
      S.design.accent = el.dataset.accent; CG.model.save();
      $$('[data-accent]', root).forEach((b) => b.setAttribute('aria-checked', String(b === el)));
      const c = $('.swatch-custom', root); if (c) c.classList.remove('is-set');
      updatePreview(false); refreshTemplateGrid(); return;
    }
    if ((el = q('[data-preset]'))) {
      const p = PRESETS.find((x) => x.k === el.dataset.preset);
      S.content.title = p.title; S.content.midline = p.mid; CG.model.save();
      $$('[data-preset]', root).forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
      ['content.title', 'content.midline'].forEach((path) => { const i = $(`[data-bind="${path}"]`, root); if (i) { i.value = getPath(path); i.dispatchEvent(new Event('input', { bubbles: true })); } });
      return;
    }
    if ((el = q('[data-pick]'))) { $(`[data-img="${el.dataset.pick}"]`, root).click(); return; }
    if ((el = q('[data-clear-img]'))) { setPath(el.dataset.clearImg, ''); CG.model.save(); renderPane(); updatePreview(false); return; }
    if ((el = q('[data-view-row]'))) { setRowIdx(+el.dataset.viewRow); return; }
    if ((el = q('[data-del-row]'))) {
      const i = S.rows.findIndex((r) => String(r.key) === el.dataset.delRow);
      if (i < 0) return;
      S.rows.splice(i, 1); S.rows.forEach((r, n) => (r.num = n + 1));
      if (!S.rows.length) { renderPane(); } else { S.rowIdx = Math.min(S.rowIdx, S.rows.length - 1); renderRows(); }
      updatePreview(false); return;
    }
    if ((el = q('[data-page]'))) { S.page += +el.dataset.page; renderRows(); return; }
    if (q('#prevRow')) return setRowIdx((S.rowIdx - 1 + S.rows.length) % S.rows.length, true);
    if (q('#nextRow')) return setRowIdx((S.rowIdx + 1) % S.rows.length, true);
    if (q('#dlOne')) return onDownloadSingle();
    if (q('#dlAll')) return onDownloadAll();
    if (q('#dlRow')) return onDownloadRow();
    if (q('#copyLink')) return onCopyLink();
    if (q('#dlTemplate')) { CG.util.download(new Blob([CG.csv.TEMPLATE], { type: 'text/csv' }), 'certificate-recipients-template.csv'); return; }
    if (q('#useSample')) { importCsv(CG.csv.SAMPLE, 'Sample data'); return; }
    if (q('#removeDups')) {
      S.rows = S.rows.filter((r) => r.status !== 'dup'); S.rows.forEach((r, n) => (r.num = n + 1));
      S.rowIdx = Math.min(S.rowIdx, Math.max(0, S.rows.length - 1)); renderRows(); updatePreview(false);
      CG.ui.toast('Duplicates removed.', 'ok'); return;
    }
    if (q('#clearRows')) { S.rows = []; S.rowIdx = 0; S.page = 0; renderPane(); updatePreview(false); return; }
  }

  function onKeydown(e) {
    const tab = e.target.closest && e.target.closest('[role="tab"]');
    if (tab && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      const i = TABS.findIndex((t) => t.id === S.tab);
      const n = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
      S.tab = n.id; renderModeAndTabs(); renderPane(); $(`#tab_${n.id}`, root).focus(); e.preventDefault();
    }
  }

  function onDrag(e) {
    const dz = e.target.closest && e.target.closest('#dropzone');
    if (!dz) return;
    e.preventDefault();
    if (e.type === 'dragover' || e.type === 'dragenter') dz.classList.add('is-over');
    else dz.classList.remove('is-over');
    if (e.type === 'drop' && e.dataTransfer.files[0]) importCsv(e.dataTransfer.files[0]);
  }

  /* ------------------------------------------------------------------- mount */
  const handlers = [];
  function on(type, fn, opts) { root.addEventListener(type, fn, opts); handlers.push([type, fn, opts]); }

  CG.views.studio = {
    mount(container) {
      root = container;
      touched = new Set();
      ensurePendingId();
      root.innerHTML = shell();
      CG.ui.hydrateIcons(root);
      on('input', onInput); on('change', onChange); on('click', onClick); on('keydown', onKeydown);
      ['dragenter', 'dragover', 'dragleave', 'drop'].forEach((t) => on(t, onDrag));
      renderModeAndTabs();
      renderPane();
      updatePreview(false);
    },
    unmount() {
      handlers.splice(0).forEach(([t, f, o]) => root && root.removeEventListener(t, f, o));
      root = null;
    },
  };
})(window);
