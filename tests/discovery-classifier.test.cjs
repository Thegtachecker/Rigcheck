const test = require('node:test');
const assert = require('node:assert/strict');

test('classifies runtime projects separately from support tools', async () => {
  const { classifyCandidate } = await import('../scripts/discovery-classifier.mjs');
  assert.equal(classifyCandidate({ repository_name: 'ProjectReCity', description: 'GTA VI static recompilation for native Windows' }).candidate_type, 'runtime_candidate');
  assert.equal(classifyCandidate({ repository_name: 'ViceLauncher', description: 'Launcher for GTA VI PC port projects' }).candidate_type, 'launcher');
  assert.equal(classifyCandidate({ repository_name: 'PortWatch', description: 'GTA VI live status tracker' }).candidate_type, 'tracker');
  assert.equal(classifyCandidate({ repository_name: 'GTA6-PC-Port-Archive', description: 'Archive of GTA VI PC projects' }).candidate_type, 'archive');
});

test('does not confuse Greater Toronto Area with Grand Theft Auto VI', async () => {
  const { classifyCandidate } = await import('../scripts/discovery-classifier.mjs');
  assert.equal(classifyCandidate({ repository_name: 'GTA6-PC-Port-Archive', description: 'An archive of information about the Greater Toronto Area' }).candidate_type, 'unrelated');
});

test('groups exact normalized descriptions without deleting candidates', async () => {
  const { enrichCandidates } = await import('../scripts/discovery-classifier.mjs');
  const rows = enrichCandidates([
    { repository_name: 'one', description: 'GTA 6 Vice City PC Port explores Wind City!' },
    { repository_name: 'two', description: 'GTA 6 Vice City PC Port explores Wind City.' },
    { repository_name: 'three', description: 'A distinct project description for another runtime.' }
  ]);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].duplicate_group, rows[1].duplicate_group);
  assert.equal(rows[0].duplicate_count, 2);
  assert.equal(rows[2].duplicate_group, null);
});

test('unclear GTA VI repositories remain unknown and require review', async () => {
  const { classifyCandidate } = await import('../scripts/discovery-classifier.mjs');
  assert.equal(classifyCandidate({ repository_name: 'mystery-project', description: 'GTA VI community project' }).candidate_type, 'unknown');
});


test('groups near-identical descriptions while retaining every candidate', async () => {
  const { enrichCandidates } = await import('../scripts/discovery-classifier.mjs');
  const rows = enrichCandidates([
    { repository_name: 'one', description: 'GTA VI native Windows port with Vulkan renderer and community compatibility testing for PC systems' },
    { repository_name: 'two', description: 'GTA VI native Windows port with Vulkan renderer and community compatibility testing for PC builds' },
    { repository_name: 'three', description: 'A completely different project providing unrelated tools and documentation for game developers' }
  ]);
  assert.equal(rows.length, 3);
  assert.equal(rows[0].duplicate_group, rows[1].duplicate_group);
  assert.equal(rows[0].duplicate_count, 2);
  assert.equal(rows[2].duplicate_group, null);
  assert.match(rows[0].duplicate_reason, /Near-identical/);
});

test('does not group short or generic descriptions', async () => {
  const { enrichCandidates } = await import('../scripts/discovery-classifier.mjs');
  const rows = enrichCandidates([
    { repository_name: 'one', description: 'GTA VI project' },
    { repository_name: 'two', description: 'GTA VI project' }
  ]);
  assert.equal(rows[0].duplicate_group, null);
  assert.equal(rows[1].duplicate_group, null);
});


test('normalizes bulk upsert rows to one stable set of database keys', async () => {
  const { toCandidateUpsertRow } = await import('../scripts/discovery-classifier.mjs');
  const a = toCandidateUpsertRow({ repository_url: 'https://github.com/a/b', repository_name: 'a/b', last_seen_at: '2026-01-01T00:00:00Z' });
  const b = toCandidateUpsertRow({ repository_url: 'https://github.com/c/d', repository_name: 'c/d', stars: 10, candidate_type: 'launcher', duplicate_group: 'desc-123' });
  assert.deepEqual(Object.keys(a), Object.keys(b));
  assert.equal(a.candidate_type, 'unknown');
  assert.equal(a.duplicate_group, null);
  assert.equal(b.candidate_type, 'launcher');
});
