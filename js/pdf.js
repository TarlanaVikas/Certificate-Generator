/* Certificate Generator — PDF export (html2canvas → jsPDF) and ZIP packaging */
(function (global) {
  'use strict';
  const CG = global.CG;
  const { W, H } = CG.templates;

  const QUALITY = {
    standard: { scale: 2, type: 'JPEG', q: 0.92, label: 'Standard' },
    high: { scale: 3, type: 'JPEG', q: 0.97, label: 'High' },
  };

  /* Certificates render inside a dedicated, minimal iframe. html2canvas clones the whole document it is
     given, so isolating the artwork (fonts + certificate CSS only) keeps every render fast regardless of
     how large the app screen is. */
  let frame = null;
  let framePromise = null;
  function getFrame() {
    if (framePromise) return framePromise;
    framePromise = new Promise((resolve, reject) => {
      frame = document.createElement('iframe');
      frame.setAttribute('aria-hidden', 'true');
      frame.tabIndex = -1;
      frame.style.cssText = `position:fixed;left:-20000px;top:0;width:${W}px;height:${H}px;border:0;pointer-events:none;visibility:hidden`;
      frame.onload = () => resolve(frame.contentDocument);
      frame.onerror = () => reject(new Error('Could not prepare the renderer'));
      frame.srcdoc =
        '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="css/fonts.css"><link rel="stylesheet" href="css/certificates.css">' +
        '<style>html,body{margin:0;padding:0;background:transparent}</style></head><body></body></html>';
      document.body.appendChild(frame);
    });
    return framePromise;
  }
  function releaseHost() {
    if (frame) { frame.remove(); frame = null; framePromise = null; }
  }

  /** Renders one certificate model to a canvas at the requested scale. Returns { canvas, qr } (qr in certificate px). */
  async function toCanvas(model, scale) {
    const doc = await getFrame();
    doc.body.innerHTML = CG.templates.render(model);
    const el = doc.body.firstElementChild;
    await CG.templates.preloadFonts(model.design.fontset, doc);
    await CG.templates.imagesReady(el);
    CG.templates.fitText(el);
    await CG.util.nextFrame();
    const qrEl = el.querySelector('.c-qr');
    let qr = null;
    if (qrEl) {
      const a = el.getBoundingClientRect(), b = qrEl.getBoundingClientRect();
      qr = { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height };
    }
    const canvas = await global.html2canvas(el, {
      scale, width: W, height: H, windowWidth: W, windowHeight: H, scrollX: 0, scrollY: 0,
      backgroundColor: null, useCORS: true, allowTaint: false, logging: false, imageTimeout: 8000,
    });
    doc.body.innerHTML = '';
    return { canvas, qr };
  }

  /* Ambient animation and blur are paused while rendering so they never compete for the main thread. */
  let working = 0;
  const begin = () => { if (!working++) document.documentElement.classList.add('is-rendering'); };
  const end = () => { if (!--working) document.documentElement.classList.remove('is-rendering'); };

  /** Builds a single-page A4 landscape PDF Blob for a certificate model. */
  async function toPdfBlob(model, quality) {
    begin();
    try { return await buildPdf(model, quality); } finally { end(); }
  }

  async function buildPdf(model, quality) {
    const Q = QUALITY[quality] || QUALITY.high;
    const { canvas, qr } = await toCanvas(model, Q.scale);
    const pdf = new global.jspdf.jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4', compress: true });
    const pw = pdf.internal.pageSize.getWidth();
    const ph = pdf.internal.pageSize.getHeight();
    const data = Q.type === 'JPEG' ? canvas.toDataURL('image/jpeg', Q.q) : canvas.toDataURL('image/png');
    pdf.addImage(data, Q.type, 0, 0, pw, ph, undefined, 'FAST');
    if (qr && model.verifyUrl) {
      const k = pw / W;
      pdf.link(qr.x * k, qr.y * k, qr.w * k, qr.h * k, { url: model.verifyUrl });
    }
    pdf.setProperties({
      title: `${model.name} — ${model.event}`,
      subject: `Certificate ${model.id}`,
      author: model.org || 'Certificate Generator',
      keywords: `certificate, ${model.id}`,
      creator: 'Certificate Generator',
    });
    canvas.width = canvas.height = 0; // free memory promptly
    return pdf.output('blob');
  }

  const fileName = (model) => `${CG.util.slug(model.name, 'certificate')}-${model.id}.pdf`;

  /**
   * Renders many certificates into one ZIP.
   * onProgress(done, total) is called after each file; ctl.cancelled aborts between files.
   */
  async function toZipBlob(models, quality, onProgress, ctl) {
    begin();
    try { return await buildZip(models, quality, onProgress, ctl); } finally { end(); }
  }

  async function buildZip(models, quality, onProgress, ctl) {
    const zip = new global.JSZip();
    const used = new Set();
    const names = [];
    for (let i = 0; i < models.length; i++) {
      if (ctl && ctl.cancelled) throw new Error('cancelled');
      const m = models[i];
      const blob = await toPdfBlob(m, quality);
      let name = fileName(m);
      while (used.has(name)) name = name.replace(/\.pdf$/, `-${i + 1}.pdf`);
      used.add(name);
      names.push(name);
      zip.file(name, blob);
      if (onProgress) onProgress(i + 1, models.length);
      await CG.util.sleep(0); // let the UI breathe between pages
    }
    const manifest = CG.csv.toCsv(
      models.map((m, i) => ({ id: m.id, name: m.name, event: m.event, date: m.date, file: names[i] || '', verification_url: m.verifyUrl })),
      ['id', 'name', 'event', 'date', 'file', 'verification_url']
    );
    zip.file('certificates.csv', manifest);
    return zip.generateAsync({ type: 'blob', compression: 'STORE' });
  }

  CG.pdf = { QUALITY, toCanvas, toPdfBlob, toZipBlob, fileName, release: releaseHost };
})(window);
