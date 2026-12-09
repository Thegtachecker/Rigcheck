// Daily discovery of public GitHub repositories that may be relevant to RigCheck.
// This only queues candidates for human verification; it never publishes a project.
const supabaseUrl = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const githubToken = process.env.GITHUB_TOKEN;
if (!supabaseUrl || !serviceKey) {
  console.log('Discovery skipped: add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY repository secrets after the Supabase project is configured.');
  process.exit(0);
}

const searches = [
  '"GTA 6" "PC port"',
  '"GTA VI" port',
  'GTA6 PC project'
];
const headers = { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
if (githubToken) headers.Authorization = `Bearer ${githubToken}`;
const candidates = new Map();

for (const q of searches) {
  const url = new URL('https://api.github.com/search/repositories');
  url.searchParams.set('q', q);
  url.searchParams.set('sort', 'updated');
  url.searchParams.set('order', 'desc');
  url.searchParams.set('per_page', '30');
  const response = await fetch(url, { headers });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub search failed (${response.status}): ${body.slice(0, 300)}`);
  }
  const result = await response.json();
  for (const repo of result.items || []) {
    const description = repo.description || '';
    const searchable = `${repo.full_name} ${description}`.toLowerCase();
    if (!/(gta\s*vi|gta\s*6|gta6|grand theft auto)/i.test(searchable)) continue;
    candidates.set(repo.html_url, {
      repository_url: repo.html_url,
      repository_name: repo.full_name,
      description: description.slice(0, 1000),
      stars: repo.stargazers_count || 0,
      pushed_at: repo.pushed_at,
      discovered_from: 'GitHub repository search',
      review_status: 'needs_review',
      last_seen_at: new Date().toISOString()
    });
  }
}

const rows = [...candidates.values()];
if (!rows.length) {
  console.log('No candidate repositories found in this run.');
  process.exit(0);
}
const endpoint = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/candidate_projects?on_conflict=repository_url`;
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
console.log(`Queued ${rows.length} GitHub repository candidates for review.`);
