/* Certificate Generator — History view */
(function (global) {
  'use strict';
  const CG = global.CG;
  const { $, $$, esc, debounce } = CG.util;
  CG.views = CG.views || {};

  const STEP = 12;
  let root = null;
  let view = null;
  let io = null;
  let busy = false;
  const handlers = [];

  const fmtDay = (ts) => new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  const refreshBadge = () => CG.app && CG.app.refreshBadge && CG.app.refreshBadge();

  function filtered() {
    const q = view.q.trim().toLowerCase();
    const now = Date.now();
    const limit = view.period === 'all' ? 0 : now - +view.period * 86400000;
    let list = CG.store.history().filter((r) => {
      if (view.tpl !== 'all' && r.design.template !== view.tpl) return false;
      if (view.type !== 'all' && (r.type || '') !== view.type) return false;
      if (limit && r.issuedAt < limit) return false;
      if (q && !(`${r.name} ${r.event} ${r.id} ${r.type || ''}`.toLowerCase().includes(q))) return false;
      return true;
    });
    if (view.sort === 'old') list.sort((a, b) => a.issuedAt - b.issuedAt);
    else if (view.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    else list.sort((a, b) => b.issuedAt - a.issuedAt);
    return list;
  }

  function shellHtml(all) {
    const types = [...new Set(all.map((r) => r.type).filter(Boolean))].sort();
    const tplIds = [...new Set(all.map((r) => r.design.template))];
    return `<div class="page-head"><div><h1>History</h1><p id="hStat"></p></div>
        <a class="btn btn-primary" href="#/studio">${CG.icon('plus', 17)}New certificate</a></div>
      <div class="toolbar" role="search">
        <div class="search">${CG.icon('search', 17)}<input class="input" id="hSearch" type="search" placeholder="Search by name, course or ID" aria-label="Search certificates" value="${esc(view.q)}" /></div>
        <select class="select" id="hTpl" aria-label="Filter by template"><option value="all">All templates</option>${tplIds.map((id) => `<option value="${id}" ${view.tpl === id ? 'selected' : ''}>${esc(CG.templates.get(id).name)}</option>`).join('')}</select>
        <select class="select" id="hType" aria-label="Filter by type"><option value="all">All types</option>${types.map((t) => `<option ${view.type === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
        <select class="select" id="hPeriod" aria-label="Filter by date issued">${[['all', 'Any time'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['365', 'Last year']].map(([v, l]) => `<option value="${v}" ${view.period === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <select class="select" id="hSort" aria-label="Sort"><option value="new" ${view.sort === 'new' ? 'selected' : ''}>Newest first</option><option value="old" ${view.sort === 'old' ? 'selected' : ''}>Oldest first</option><option value="name" ${view.sort === 'name' ? 'selected' : ''}>Name A to Z</option></select>
        <button class="btn" type="button" id="hExport">${CG.icon('file', 16)}Export log</button>
        <button class="btn btn-danger" type="button" id="hClear">${CG.icon('trash', 16)}Clear all</button>
      </div><div id="hBulk"></div><div id="hList"></div>`;
  }

  function emptyHtml() {
    return `<div class="page-head"><div><h1>History</h1><p>Every certificate you download is kept here, so you can find it, re-download it or share its verification link later.</p></div></div>
      <div class="empty"><div class="em-icon">${CG.icon('award', 28)}</div><h2>No certificates yet</h2><p>Create your first certificate and it will appear here, saved in this browser.</p>
      <a class="btn btn-primary" href="#/studio">${CG.icon('plus', 17)}Create a certificate</a></div>`;
  }

  function cardHtml(r) {
    const on = view.selected.has(r.id);
    return `<article class="hcard ${on ? 'is-selected' : ''}" data-id="${esc(r.id)}">
      <button class="sel" type="button" data-sel="${esc(r.id)}" role="checkbox" aria-checked="${on}" aria-label="Select ${esc(r.name)}">${CG.icon('check', 14)}</button>
      <button class="thumb" type="button" data-preview="${esc(r.id)}" aria-label="Preview certificate for ${esc(r.name)}"><span class="cert-frame" style="position:absolute;inset:0;aspect-ratio:auto;box-shadow:none;border-radius:0"><span class="cert-skel"></span></span></button>
      <div class="hbody"><h3 title="${esc(r.name)}">${esc(r.name)}</h3><p title="${esc(r.event)}">${esc(r.event)}</p>
        <div class="id"><b class="num">${esc(r.id)}</b><span>${fmtDay(r.issuedAt)}</span></div></div>
      <div class="hactions"><button class="btn btn-quiet btn-sm btn-icon" type="button" data-preview="${esc(r.id)}" aria-label="Preview" title="Preview">${CG.icon('eye', 16)}</button>
        <button class="btn btn-quiet btn-sm btn-icon" type="button" data-dl="${esc(r.id)}" aria-label="Download PDF" title="Download PDF">${CG.icon('download', 16)}</button>
        <button class="btn btn-quiet btn-sm btn-icon" type="button" data-link="${esc(r.id)}" aria-label="Copy verification link" title="Copy verification link">${CG.icon('link', 16)}</button>
        <span class="spacer"></span>
        <button class="btn btn-quiet btn-sm btn-icon btn-danger" type="button" data-del="${esc(r.id)}" aria-label="Delete" title="Delete">${CG.icon('trash', 16)}</button></div></article>`;
  }

  function observeThumbs() {
    if (io) io.disconnect();
    const mount = (card) => {
      const rec = CG.store.findRecord(card.dataset.id);
      const frame = $('.cert-frame', card);
      if (!rec || !frame || frame.dataset.done) return;
      frame.dataset.done = '1';
      CG.ui.mountCert(frame, CG.model.modelFromRecord(rec));
    };
    if (!('IntersectionObserver' in global)) { $$('.hcard', root).forEach(mount); return; }
    io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) { mount(en.target); io.unobserve(en.target); } });
    }, { rootMargin: '300px' });
    $$('.hcard', root).forEach((c) => io.observe(c));
  }

  function renderBulk() {
    const n = view.selected.size;
    $('#hBulk', root).innerHTML = n
      ? `<div class="bulkbar" role="region" aria-label="Selection"><strong>${n} selected</strong><span class="spacer"></span>
         <button class="btn btn-sm btn-primary" type="button" id="hZip">${CG.icon('archive', 15)}Download as ZIP</button>
         <button class="btn btn-sm btn-danger" type="button" id="hDelSel">${CG.icon('trash', 15)}Delete</button>
         <button class="btn btn-sm btn-quiet" type="button" id="hUnsel">Clear selection</button></div>` : '';
  }

  function renderList() {
    const all = CG.store.history();
    const list = filtered();
    const stat = $('#hStat', root);
    const last = all.length ? Math.max.apply(null, all.map((r) => r.issuedAt)) : 0;
    stat.textContent = `${all.length} certificate${all.length === 1 ? '' : 's'} issued${last ? `, most recently on ${fmtDay(last)}` : ''}. Stored only in this browser.`;
    const box = $('#hList', root);
    if (!list.length) {
      box.innerHTML = `<div class="empty"><div class="em-icon">${CG.icon('search', 26)}</div><h2>No matches</h2><p>Nothing fits those filters. Try a different search or clear the filters.</p>
        <button class="btn" type="button" id="hReset">Reset filters</button></div>`;
    } else {
      const shown = list.slice(0, view.shown);
      box.innerHTML = `<div class="hgrid">${shown.map(cardHtml).join('')}</div>${list.length > shown.length
        ? `<div style="text-align:center;margin-top:22px"><button class="btn" type="button" id="hMore">Show ${Math.min(STEP, list.length - shown.length)} more <span style="color:var(--tx-3)">(${list.length - shown.length} left)</span></button></div>` : ''}`;
      CG.ui.hydrateIcons(box);
      observeThumbs();
    }
    renderBulk();
  }

  /* ------------------------------------------------------------------ actions */
  async function downloadRecord(id) {
    const rec = CG.store.findRecord(id);
    if (!rec || busy) return;
    busy = true;
    const p = CG.ui.progress({ title: 'Preparing your PDF', sub: 'Rendering at print quality…', indeterminate: true });
    try {
      const model = CG.model.modelFromRecord(rec);
      const blob = await CG.pdf.toPdfBlob(model, CG.model.state.design.quality);
      CG.util.download(blob, CG.pdf.fileName(model));
      p.success('PDF ready', 'The file has been downloaded.', 0);
    } catch (e) {
      console.error(e);
      p.fail('Could not create the PDF', e && e.message ? e.message : 'Try again.');
    } finally { busy = false; CG.pdf.release(); }
  }

  async function downloadSelected() {
    if (busy) return;
    const recs = [...view.selected].map((id) => CG.store.findRecord(id)).filter(Boolean);
    if (!recs.length) return;
    busy = true;
    const p = CG.ui.progress({ title: `Creating ${recs.length} PDF${recs.length > 1 ? 's' : ''}`, sub: 'Starting…', cancellable: true });
    try {
      const blob = await CG.pdf.toZipBlob(recs.map(CG.model.modelFromRecord), CG.model.state.design.quality, (d, t) => p.update(d, t, `Rendered ${d} of ${t}`), p);
      CG.util.download(blob, 'certificates-selection.zip');
      p.success('Your ZIP is ready', `${recs.length} certificate${recs.length > 1 ? 's' : ''} downloaded.`);
    } catch (e) {
      if (e && e.message === 'cancelled') { p.close(); CG.ui.toast('Cancelled.', 'info'); }
      else { console.error(e); p.fail('Could not create the ZIP', e && e.message ? e.message : 'Try again.'); }
    } finally { busy = false; CG.pdf.release(); }
  }

  async function copyLink(id) {
    const rec = CG.store.findRecord(id);
    if (!rec) return;
    const url = CG.model.modelFromRecord(rec).verifyUrl;
    const ok = await CG.util.copyText(url);
    CG.ui.toast(ok ? 'Verification link copied.' : 'Could not copy automatically.', ok ? 'ok' : 'bad');
  }

  async function deleteIds(ids, label) {
    const ok = await CG.ui.confirm({ title: `Delete ${label}?`, body: 'This removes it from History only. Files you already downloaded are not affected, and the QR code on them will still verify.', confirmText: 'Delete', danger: true });
    if (!ok) return;
    CG.store.removeRecords(ids);
    ids.forEach((i) => view.selected.delete(i));
    refreshBadge();
    CG.ui.toast(`Deleted ${ids.length} certificate${ids.length > 1 ? 's' : ''}.`, 'ok');
    root.innerHTML = '';
    rerender();
  }

  function openPreview(id) {
    const rec = CG.store.findRecord(id);
    if (!rec) return;
    const model = CG.model.modelFromRecord(rec);
    const m = CG.ui.openModal({
      size: 'lg', label: `Certificate for ${rec.name}`,
      html: `<div class="modal-split"><div class="left"><div class="cert-frame" id="pvFrame" style="box-shadow:0 30px 60px -28px rgba(0,0,0,.8)"><div class="cert-skel"></div></div></div>
        <div class="right"><h2>${esc(rec.name)}</h2><p>${esc(rec.event)}</p>
        <dl class="dl" style="margin-top:18px"><dt>Certificate ID</dt><dd class="num">${esc(rec.id)}</dd><dt>Date</dt><dd>${esc(rec.date || 'Not set')}</dd><dt>Type</dt><dd class="plain">${esc(rec.type || 'Not set')}</dd>
        <dt>Template</dt><dd class="plain">${esc(CG.templates.get(rec.design.template).name)}</dd><dt>Issued</dt><dd class="plain">${fmtDay(rec.issuedAt)}</dd></dl>
        <div style="display:grid;gap:10px;margin-top:auto;padding-top:22px"><button class="btn btn-primary" type="button" data-act="dl" data-autofocus>${CG.icon('download', 17)}Download PDF</button>
        <div style="display:flex;gap:10px"><button class="btn" style="flex:1" type="button" data-act="link">${CG.icon('link', 16)}Copy link</button><a class="btn" style="flex:1" href="${esc(model.verifyUrl)}" data-act="verify" data-close>${CG.icon('shield', 16)}Verify</a></div></div></div></div>`,
    });
    CG.ui.mountCert($('#pvFrame', m.el), model);
    m.el.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'dl') { m.close(); downloadRecord(id); }
      if (a.dataset.act === 'link') copyLink(id);
      if (a.dataset.act === 'verify') { e.preventDefault(); m.close(); location.hash = '#/verify?c=' + model.verifyUrl.split('c=')[1]; }
    });
  }

  function exportLog() {
    const rows = CG.store.history().map((r) => ({ id: r.id, name: r.name, event: r.event, type: r.type || '', date: r.date, issued_at: new Date(r.issuedAt).toISOString(), template: r.design.template, organisation: (r.issuer && r.issuer.org) || '' }));
    CG.util.download(new Blob([CG.csv.toCsv(rows, ['id', 'name', 'event', 'type', 'date', 'issued_at', 'template', 'organisation'])], { type: 'text/csv' }), 'certificate-history.csv');
  }

  /* ------------------------------------------------------------------ plumbing */
  function rerender() {
    if (!root) return;
    const all = CG.store.history();
    if (!all.length) { root.innerHTML = emptyHtml(); CG.ui.hydrateIcons(root); return; }
    if (!$('#hList', root)) { root.innerHTML = shellHtml(all); CG.ui.hydrateIcons(root); }
    renderList();
  }

  function onClick(e) {
    const q = (s) => e.target.closest(s);
    let el;
    if ((el = q('[data-sel]'))) {
      const id = el.dataset.sel;
      view.selected.has(id) ? view.selected.delete(id) : view.selected.add(id);
      const card = el.closest('.hcard');
      card.classList.toggle('is-selected', view.selected.has(id));
      el.setAttribute('aria-checked', String(view.selected.has(id)));
      renderBulk(); CG.ui.hydrateIcons($('#hBulk', root)); return;
    }
    if ((el = q('[data-preview]'))) return openPreview(el.dataset.preview);
    if ((el = q('[data-dl]'))) return downloadRecord(el.dataset.dl);
    if ((el = q('[data-link]'))) return copyLink(el.dataset.link);
    if ((el = q('[data-del]'))) return deleteIds([el.dataset.del], 'this certificate');
    if (q('#hMore')) { view.shown += STEP; return renderList(); }
    if (q('#hZip')) return downloadSelected();
    if (q('#hDelSel')) return deleteIds([...view.selected], `${view.selected.size} certificates`);
    if (q('#hUnsel')) { view.selected.clear(); return renderList(); }
    if (q('#hExport')) return exportLog();
    if (q('#hReset')) { Object.assign(view, { q: '', tpl: 'all', type: 'all', period: 'all', sort: 'new', shown: STEP }); root.innerHTML = ''; return rerender(); }
    if (q('#hClear')) {
      CG.ui.confirm({ title: 'Clear all history?', body: 'Every saved certificate record will be removed from this browser. Downloaded files are not affected.', confirmText: 'Clear history', danger: true }).then((ok) => {
        if (!ok) return;
        CG.store.clearHistory(); view.selected.clear(); refreshBadge(); CG.ui.toast('History cleared.', 'ok'); rerender();
      });
    }
  }

  const onSearch = debounce((v) => { view.q = v; view.shown = STEP; renderList(); }, 180);
  function onInput(e) { if (e.target.id === 'hSearch') onSearch(e.target.value); }
  function onChange(e) {
    const map = { hTpl: 'tpl', hType: 'type', hPeriod: 'period', hSort: 'sort' };
    if (map[e.target.id]) { view[map[e.target.id]] = e.target.value; view.shown = STEP; renderList(); }
  }

  CG.views.history = {
    mount(container) {
      root = container;
      view = { q: '', tpl: 'all', type: 'all', period: 'all', sort: 'new', shown: STEP, selected: new Set() };
      [['click', onClick], ['input', onInput], ['change', onChange]].forEach(([t, f]) => { root.addEventListener(t, f); handlers.push([t, f]); });
      root.innerHTML = '';
      rerender();
    },
    unmount() {
      handlers.splice(0).forEach(([t, f]) => root && root.removeEventListener(t, f));
      if (io) io.disconnect();
      root = null;
    },
  };
})(window);
