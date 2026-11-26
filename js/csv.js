/* Certificate Generator — CSV import: flexible headers, row-level validation, duplicate detection */
(function (global) {
  'use strict';
  const CG = global.CG;

  const ALIASES = {
    name: ['name', 'recipient', 'recipientname', 'participant', 'participantname', 'fullname', 'student', 'studentname'],
    event: ['eventname', 'event', 'course', 'coursename', 'title', 'achievement', 'program', 'programme', 'activity'],
    date: ['dateofevent', 'date', 'eventdate', 'completiondate', 'issuedate', 'dateofcompletion'],
    type: ['eventtype', 'type', 'category', 'kind'],
    cid: ['certificateid', 'certid', 'id', 'serial', 'serialnumber'],
  };

  const MAX_ROWS = 1000;
  const norm = (h) => String(h || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  const SAMPLE =
    'name,date_of_event,event_name,event_type\n' +
    'Amara Okonkwo,15-03-2024,Introduction to Data Visualisation,Workshop\n' +
    'Lucas Ferreira,15-03-2024,Introduction to Data Visualisation,Workshop\n' +
    'Priya Raman,22-03-2024,Leadership Essentials,Training\n' +
    'Mei-Ling Zhou,22-03-2024,Leadership Essentials,Training\n' +
    'José Álvarez,05-04-2024,Annual Design Systems Conference,Conference\n';

  const TEMPLATE = 'name,date_of_event,event_name,event_type\n';

  const MAX_NAME = 80;
  const MAX_EVENT = 120;
  let seq = 0;

  function mapHeaders(fields) {
    const map = {};
    fields.forEach((f) => {
      const n = norm(f);
      Object.keys(ALIASES).forEach((key) => {
        if (!map[key] && ALIASES[key].includes(n)) map[key] = f;
      });
    });
    return map;
  }

  const dupKey = (r) => [r.name, r.event, r.date].map((x) => String(x).trim().toLowerCase()).join('|');

  /** Re-checks every row and refreshes the `issues` / `status` fields. Safe to call after edits. */
  function validateRows(rows) {
    const seen = new Map();
    rows.forEach((r) => {
      r.issues = [];
      r.status = 'ok';
      if (!String(r.name).trim()) r.issues.push('Name is missing');
      else if (r.name.length > MAX_NAME) r.issues.push(`Name is longer than ${MAX_NAME} characters`);
      if (!String(r.event).trim()) r.issues.push('Course or event is missing');
      else if (r.event.length > MAX_EVENT) r.issues.push(`Event is longer than ${MAX_EVENT} characters`);
      if (r.issues.length) r.status = 'bad';
    });
    rows.forEach((r) => {
      if (r.status === 'bad') return;
      const k = dupKey(r);
      if (seen.has(k)) {
        r.status = 'dup';
        r.issues.push(`Same as row ${seen.get(k)}`);
      } else seen.set(k, r.num);
    });
    return {
      total: rows.length,
      ok: rows.filter((r) => r.status === 'ok').length,
      bad: rows.filter((r) => r.status === 'bad').length,
      dup: rows.filter((r) => r.status === 'dup').length,
    };
  }

  function rowsFromRecords(records, map) {
    seq = 0;
    return records.map((rec, i) => ({
      key: ++seq,
      num: i + 1,
      name: String(rec[map.name] || '').trim().replace(/\s+/g, ' '),
      event: String(rec[map.event] || '').trim().replace(/\s+/g, ' '),
      date: map.date ? String(rec[map.date] || '').trim() : '',
      type: map.type ? String(rec[map.type] || '').trim() : '',
      cid: map.cid ? String(rec[map.cid] || '').trim().toUpperCase() : '',
      id: '',
    }));
  }

  function parseText(text, label) {
    return new Promise((resolve, reject) => {
      global.Papa.parse(text, {
        header: true,
        skipEmptyLines: 'greedy',
        transformHeader: (h) => String(h).trim(),
        complete(res) {
          const fields = (res.meta && res.meta.fields) || [];
          if (!fields.length || !res.data.length) {
            return reject(new Error(`${label || 'The file'} has no data rows. Add a header row and at least one recipient.`));
          }
          const map = mapHeaders(fields);
          const missing = [];
          if (!map.name) missing.push('name');
          if (!map.event) missing.push('event_name');
          if (missing.length) {
            return reject(new Error(`Missing required column${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}. Found: ${fields.join(', ')}.`));
          }
          let records = res.data;
          const notes = [];
          if (records.length > MAX_ROWS) {
            notes.push(`Only the first ${MAX_ROWS} rows were imported (file has ${records.length}).`);
            records = records.slice(0, MAX_ROWS);
          }
          const structural = res.errors.filter((e) => e.type === 'Quotes').length;
          if (structural) notes.push('Some rows have unbalanced quotes and may be mis-read. Check them below.');
          const rows = rowsFromRecords(records, map);
          resolve({ rows, notes, optional: { date: !!map.date, type: !!map.type, cid: !!map.cid } });
        },
        error(err) {
          reject(new Error('Could not read the file: ' + (err && err.message ? err.message : 'unknown error')));
        },
      });
    });
  }

  function parseFile(file) {
    if (!file) return Promise.reject(new Error('No file selected.'));
    if (!/\.(csv|txt)$/i.test(file.name) && !/csv|text\/plain/.test(file.type)) {
      return Promise.reject(new Error('Please choose a .csv file. Export your spreadsheet as CSV (comma separated) first.'));
    }
    if (file.size > 5 * 1024 * 1024) return Promise.reject(new Error('That file is larger than 5 MB. Split it into smaller files.'));
    return file.text().then((t) => parseText(t, file.name));
  }

  const toCsv = (rows, cols) => {
    const q = (v) => {
      let s = String(v == null ? '' : v);
      if (/^[=+\-@]/.test(s)) s = "'" + s; // neutralise spreadsheet formulas
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return [cols.join(',')].concat(rows.map((r) => cols.map((c) => q(r[c])).join(','))).join('\r\n');
  };

  CG.csv = { SAMPLE, TEMPLATE, parseFile, parseText, validateRows, toCsv, MAX_NAME, MAX_EVENT, MAX_ROWS };
})(window);
