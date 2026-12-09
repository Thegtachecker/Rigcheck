const test = require('node:test');
const assert = require('node:assert/strict');
const { safeHttpsUrl, renderProjectSources, renderProjectUpdates } = require('../project-info.js');

test('only HTTPS source URLs are accepted', () => {
  assert.equal(safeHttpsUrl('https://example.com/source'), 'https://example.com/source');
  assert.equal(safeHttpsUrl('javascript:alert(1)'), null);
  assert.equal(safeHttpsUrl('http://example.com'), null);
  assert.equal(safeHttpsUrl('not a url'), null);
});

test('source labels are escaped and unsafe links are omitted', () => {
  const html = renderProjectSources([
    { source_name: '<img src=x onerror=alert(1)>', source_url: 'https://example.com', source_type: 'official_repository' },
    { source_name: 'Bad link', source_url: 'javascript:alert(1)' }
  ]);
  assert.match(html, /&lt;img/);
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /javascript:/);
  assert.match(html, /rel="noopener noreferrer"/);
});

test('only published updates with safe links appear, newest three first', () => {
  const updates = [1, 2, 3, 4].map(day => ({
    headline: `Update ${day}`, source_url: `https://example.com/${day}`,
    source_published_at: `2026-12-0${day}T00:00:00Z`, published: true
  }));
  updates.push({ headline: 'Private', source_url: 'https://example.com/private', published: false });
  updates.push({ headline: 'Unsafe', source_url: 'javascript:alert(1)', published: true });
  const html = renderProjectUpdates(updates);
  assert.match(html, /Update 4/);
  assert.match(html, /Update 2/);
  assert.doesNotMatch(html, /Update 1/);
  assert.doesNotMatch(html, /Private|Unsafe|javascript:/);
});
