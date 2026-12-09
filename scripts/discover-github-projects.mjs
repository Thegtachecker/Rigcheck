// Daily discovery of public GitHub repositories that may be relevant to RigCheck.
// Classification and duplicate groups are review aids only. Nothing is auto-approved or published.
import { enrichCandidates, toCandidateUpsertRow } from './discovery-classifier.mjs';

const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const githubToken = process.env.GITHUB_TOKEN;
if (!supabaseUrl || !serviceKey) {
  console.log('Discovery skipped: add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY repository secrets after the Supabase project is configured.');
  process.exit(0);
}

const searches = [
  '"GTA 6" "PC port"',
  '"GTA VI" PC',
  'GTA6 PC project',
  '"GTA VI" recompilation',
  '"GTA 6" launcher'
];
const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
if (githubToken) headers.Authorization = `Bearer ${githubToken}`;
const discovered = new Map();

for (const q of searches) {
  const url = new URL('https://api.github.com/search/repositories');
  url.searchParams.set('q', q);
  url.searchParams.set('sort', 'updated');
  url.searchParams.set('order', 'desc');
  url.searchParams.set('per_page', '50');
  const response = await fetch(url, { headers });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub search failed (${response.status}): ${body.slice(0, 300)}`);
  }
  const result = await response.json();
  for (const repo of result.items || []) {
    const name = repo.full_name || '';
    const description = repo.description || '';
    const searchable = `${name} ${description}`;
    if (!/(gta\s*vi|gta\s*6|gta6|grand theft auto)/i.test(searchable)) continue;
    discovered.set(repo.html_url, {
      repository_url: repo.html_url,
      repository_name: name,
      description: description.slice(0, 1000),
      stars: repo.stargazers_count || 0,
      pushed_at: repo.pushed_at,
      discovered_from: 'GitHub repository search',
      review_status: 'needs_review',
      last_seen_at: new Date().toISOString()
    });
  }
}

// Reclassify the existing queue too, so the current backlog benefits on the next run.
const base = supabaseUrl.replace(/\/$/, '');
const existingResponse = await fetch(`${base}/rest/v1/candidate_projects?select=repository_url,repository_name,description,stars,pushed_at,review_status,discovered_from,last_seen_at&limit=1000`, {
  headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, Accept: 'application/json' }
});
if (!existingResponse.ok) throw new Error(`Supabase candidate read failed (${existingResponse.status}): ${(await existingResponse.text()).slice(0, 500)}`);
const existing = await existingResponse.json();
const candidates = new Map(existing.map(row => [row.repository_url, row]));
const runSeenAt = new Date().toISOString();
for (const [url, candidate] of discovered) {
  const previous = candidates.get(url);
  candidates.set(url, {
    ...previous,
    ...candidate,
    // Never reset a moderator's accepted/rejected decision during rediscovery.
    review_status: previous?.review_status ?? candidate.review_status ?? 'needs_review',
    last_seen_at: runSeenAt
  });
}

const rows = enrichCandidates([...candidates.values()]).map(toCandidateUpsertRow);
if (!rows.length) {
  console.log('No candidate repositories found in this run.');
  process.exit(0);
}
const endpoint = `${base}/rest/v1/candidate_projects?on_conflict=repository_url`;
const response = await fetch(endpoint, {
  method: 'POST',
  headers: {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=minimal'
  },
  body: JSON.stringify(rows)
});
if (!response.ok) throw new Error(`Supabase upsert failed (${response.status}): ${(await response.text()).slice(0, 500)}`);

const counts = rows.reduce((acc, row) => (acc[row.candidate_type] = (acc[row.candidate_type] || 0) + 1, acc), {});
const duplicateRows = rows.filter(row => row.duplicate_group).length;
console.log(`Reviewed ${rows.length} candidates (new + existing).`);
console.log(`Type counts: ${JSON.stringify(counts)}`);
console.log(`Possible duplicate-description rows: ${duplicateRows}.`);
console.log('All records remain in needs_review unless previously changed by a reviewer; no project was auto-approved or published.');
