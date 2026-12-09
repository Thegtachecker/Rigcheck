const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('homepage has unique ids', () => {
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, new Set(ids).size);
});

test('ads are disabled by default and privacy policy is linked', () => {
  assert.match(html, /client:\s*''/);
  assert.match(html, /top:\s*''/);
  assert.match(html, /bottom:\s*''/);
  assert.match(html, /href="\.\/privacy\.html"/);
  assert.match(html, /data-rigcheck-ad-slot="top"/);
  assert.match(html, /data-rigcheck-ad-slot="bottom"/);
});

test('homepage loads every local helper and ad bootstrap', () => {
  for (const asset of ['consensus.js', 'gpu-match.js', 'hardware-summary.js', 'project-info.js', 'ads.js']) {
    assert.ok(fs.existsSync(path.join(__dirname, '..', asset)), `${asset} exists`);
    assert.match(html, new RegExp(`src="\\.\\/${asset.replace('.', '\\.')}"`));
  }
});

test('privacy policy is included in the deployable site', () => {
  assert.ok(fs.existsSync(path.join(__dirname, '..', 'privacy.html')));
});
