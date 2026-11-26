/* Dependency-free tests for identifiers, hashing, dates and verification payloads.
   Run with: node tests/core.test.js */
'use strict';
const assert = require('assert');
const crypto = require('crypto');

global.window = global;
global.localStorage = { getItem: () => null, setItem: () => {} };
global.btoa = (s) => Buffer.from(s, 'binary').toString('base64');
global.atob = (s) => Buffer.from(s, 'base64').toString('binary');
global.location = { href: 'https://example.org/certs/index.html#/studio' };
require('../js/core.js');
const { verify, util } = global.CG;

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log('  ok  ' + name); };

test('sha256 matches Node crypto for edge-case lengths', () => {
  ['', 'abc', 'é日本語 '.repeat(40), 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'a'.repeat(1000)].forEach((s) => {
    assert.strictEqual(verify.sha256(s), crypto.createHash('sha256').update(s).digest('hex'));
  });
});

test('ids use the prefix, are well formed and unique', () => {
  const seen = new Set();
  for (let i = 0; i < 500; i++) {
    const id = verify.newId('acme', seen);
    assert.match(id, /^ACME-[2-9A-HJKMNP-Z]{4}-[2-9A-HJKMNP-Z]{4}$/);
    assert(!seen.has(id));
    seen.add(id);
  }
  assert.match(verify.newId('', new Set()), /^CG-/);
});

test('payload round-trips and is valid', () => {
  const r = { id: 'CG-ABCD-EFGH', name: 'José Álvarez', event: 'Typography 101', date: '15 March 2024', org: 'Studio' };
  const url = verify.buildUrl(r, '');
  assert(url.startsWith('https://example.org/certs/index.html#/verify?c='));
  const out = verify.parsePayload(url.split('c=')[1]);
  assert.strictEqual(out.valid, true);
  assert.strictEqual(out.data.name, 'José Álvarez');
});

test('tampering with any field invalidates the code', () => {
  const r = { id: 'CG-ABCD-EFGH', name: 'A B', event: 'Course', date: '1 May 2024', org: 'Org' };
  const payload = verify.buildPayload(r);
  const json = JSON.parse(Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
  ['n', 'e', 'd', 'o', 'i'].forEach((k) => {
    const bad = Object.assign({}, json, { [k]: json[k] + 'x' });
    const enc = Buffer.from(JSON.stringify(bad)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    assert.strictEqual(verify.parsePayload(enc).valid, false, 'field ' + k);
  });
});

test('malformed payloads throw', () => {
  assert.throws(() => verify.parsePayload('not-base64!!'));
  assert.throws(() => verify.parsePayload(Buffer.from('{"v":2}').toString('base64')));
});

test('custom verification base must be http(s)', () => {
  assert.strictEqual(verify.resolveBase('https://certs.example.com/v/#x'), 'https://certs.example.com/v/');
  assert.strictEqual(verify.resolveBase('javascript:alert(1)'), 'https://example.org/certs/index.html');
});

test('date parsing and formatting', () => {
  assert.strictEqual(util.formatDate('15-03-2024', 'long'), '15 March 2024');
  assert.strictEqual(util.formatDate('2024-03-05', 'us'), 'March 5, 2024');
  assert.strictEqual(util.formatDate('2024-03-05', 'iso'), '2024-03-05');
  assert.strictEqual(util.formatDate('03/25/2024', 'long'), '25 March 2024');
  assert.strictEqual(util.formatDate('31-02-2024', 'long'), '31-02-2024');
  assert.strictEqual(util.formatDate('Spring 2024', 'long'), 'Spring 2024');
  assert.strictEqual(util.formatDate('2024-03-05', 'raw'), '2024-03-05');
});

test('html escaping', () => {
  assert.strictEqual(util.esc('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
});

test('colour contrast helper reaches the requested ratio', () => {
  const c = util.color;
  const out = c.ensureContrast('#3d3a35', '#1c1a17', 4.5);
  assert(c.contrast(out, '#1c1a17') >= 4.5);
});

console.log(`\n${passed} tests passed`);
