const test = require('node:test');
const assert = require('node:assert/strict');
const { safeHttpsUrl, renderProjectSources, renderProjectUpdates } = require('../project-info.js');

test('external HTTPS URLs are never returned for display', () => {
  assert.equal(safeHttpsUrl('https://example.com/source'), null);
  assert.equal(safeHttpsUrl('javascript:alert(1)'), null);
  assert.equal(safeHttpsUrl('http://example.com'), null);
  assert.equal(safeHttpsUrl('not a url'), null);
});

test('project source listings explain that external links are not provided', () => {
  const html = renderProjectSources([
    { source_name: 'Repository', source_url: 'https://github.com/example/project' },
    { source_name: 'Build', source_url: 'https://example.com/build.zip' }
  ]);
  assert.match(html, /External project, repository, build, and download links are not provided/);
  assert.doesNotMatch(html, /<a\s|github\.com|build\.zip/);
});

test('project update listings do not expose external URLs or build links', () => {
  const html = renderProjectUpdates([
    { headline: 'New build', source_url: 'https://example.com/build', published: true }
  ]);
  assert.match(html, /External project and build links are not provided/);
  assert.doesNotMatch(html, /<a\s|example\.com|New build/);
});
