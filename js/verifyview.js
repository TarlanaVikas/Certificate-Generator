/* Certificate Generator — Verify view */
(function (global) {
  'use strict';
  const CG = global.CG;
  const { $, esc } = CG.util;
  CG.views = CG.views || {};

  let root = null;
  const handlers = [];

  const BADGE = {
    ok: '<path class="tick" d="M19 32.5l8 8 16-17"/>',
    bad: '<path class="tick" d="M22 22l20 20M42 22L22 42"/>',
    warn: '<path class="tick" d="M32 20v15M32 43h.01"/>',
  };
  const badge = (kind) =>
    `<div class="seal-badge"><svg class="draw" viewBox="0 0 64 64" width="62" height="62" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle class="ring-c" cx="32" cy="32" r="30"/>${BADGE[kind]}</svg></div>`;

  const details = (d) =>
    `<dl class="dl"><dt>Recipient</dt><dd>${esc(d.name)}</dd><dt>Course or event</dt><dd>${esc(d.event || 'Not stated')}</dd><dt>Date</dt><dd>${esc(d.date || 'Not stated')}</dd>
     <dt>Issued by</dt><dd>${esc(d.org || 'Not stated')}</dd><dt>Certificate ID</dt><dd class="num">${esc(d.id)}</dd>${d.code ? `<dt>Integrity code</dt><dd class="num">${esc(String(d.code).toUpperCase())}</dd>` : ''}</dl>`;

  const result = (kind, title, lead, body, note) =>
    `<div class="result ${kind}" role="status"><div class="result-head">${badge(kind)}<div><h2>${esc(title)}</h2><p>${esc(lead)}</p></div></div>${body}${note ? `<div class="note">${CG.icon('info', 17)}<span>${note}</span></div>` : ''}</div>`;

  const CAVEAT = 'This confirms that the printed details match the code in the QR. It cannot prove who created the certificate, so contact the issuer if it matters.';

  function verify(input) {
    const text = String(input || '').trim();
    const out = $('#verifyOut', root);
    if (!text) {
      out.innerHTML = result('warn', 'Nothing to check', 'Paste a verification link or a certificate ID above.', '', '');
      return;
    }
    const m = text.match(/(?:^|[?&#])c=([A-Za-z0-9_-]+)/) || (/^[A-Za-z0-9_-]{60,}$/.test(text) ? [null, text] : null);
    if (m) {
      try {
        const { data, valid } = CG.verify.parsePayload(m[1]);
        const local = CG.store.findRecord(data.id);
        if (!valid) {
          out.innerHTML = result('bad', 'Details do not match', 'The details in this link were changed after the certificate was issued.', details(data), 'Treat this certificate as unverified and contact the issuer.');
        } else if (local && (local.name !== data.name || local.event !== data.event || local.date !== data.date)) {
          out.innerHTML = result('warn', 'Conflicts with a saved record', 'The integrity code is valid, but this browser has a different record for the same ID.', details(data) + `<p class="hint" style="margin-top:14px">Saved record: ${esc(local.name)}, ${esc(local.event)}, ${esc(local.date)}.</p>`, 'Contact the issuer to confirm which version is correct.');
        } else {
          out.innerHTML = result('ok', 'Certificate verified', local ? 'Details match the code and a record in this browser.' : 'Details match the integrity code in the QR.', details(data), CAVEAT);
        }
      } catch (e) {
        out.innerHTML = result('bad', 'Unreadable link', 'That does not look like a Certificate Generator verification link.', '', 'Scan the QR code again, or paste the full link.');
      }
      return;
    }
    const id = text.toUpperCase().replace(/\s+/g, '');
    const rec = CG.store.findRecord(id);
    if (rec) {
      const code = CG.verify.checksum({ id: rec.id, name: rec.name, event: rec.event, date: rec.date, org: rec.issuer && rec.issuer.org });
      out.innerHTML = result('ok', 'Found in this browser', 'This certificate was issued from this browser.', details({ id: rec.id, name: rec.name, event: rec.event, date: rec.date, org: rec.issuer && rec.issuer.org, code }),
        'Looking up an ID only works on the device that issued it. To check a certificate from anywhere, scan its QR code.');
    } else {
      out.innerHTML = result('warn', 'No record found here', `There is no certificate with the ID ${id} in this browser.`, '', 'IDs are stored on the device that issued them. Scan the certificate’s QR code to verify it using the details inside the code.');
    }
  }

  function onClick(e) {
    if (e.target.closest('#verifyBtn')) verify($('#verifyInput', root).value);
  }
  function onKey(e) {
    if (e.key === 'Enter' && e.target.id === 'verifyInput') { e.preventDefault(); verify(e.target.value); }
  }

  CG.views.verify = {
    mount(container, params) {
      root = container;
      root.innerHTML = `<div class="page verify-card"><div class="page-head"><div><h1>Verify a certificate</h1>
        <p>Scan the QR code on a certificate, or paste its verification link or ID below.</p></div></div>
        <div class="panel panel-pad"><div class="verify-form"><input class="input" id="verifyInput" type="text" placeholder="Paste a verification link or an ID like CG-7K4M-Q9XD" aria-label="Verification link or certificate ID" autocomplete="off" spellcheck="false" />
        <button class="btn btn-primary" type="button" id="verifyBtn">${CG.icon('shield', 17)}Verify</button></div>
        <p class="hint">Verification happens entirely in your browser. Nothing is uploaded.</p></div><div id="verifyOut" aria-live="polite"></div></div>`;
      [['click', onClick], ['keydown', onKey]].forEach(([t, f]) => { root.addEventListener(t, f); handlers.push([t, f]); });
      if (params && params.c) {
        verify('?c=' + params.c);
      }
    },
    unmount() { handlers.splice(0).forEach(([t, f]) => root && root.removeEventListener(t, f)); root = null; },
  };
})(window);
