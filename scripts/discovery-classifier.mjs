import { createHash } from 'node:crypto';

const patterns = [
  { type: 'unrelated', re: /greater toronto area|toronto\s+area|gta\s+real\s+estate|gta\s+transport|gta\s+airport/i, reason: 'GTA acronym appears to refer to a non-game subject', confidence: 0.96 },
  { type: 'launcher', re: /\b(launcher|launching|installer|install(?:er|ation)?|mod manager)\b/i, reason: 'Describes a launcher or installation utility, not a game runtime', confidence: 0.94 },
  { type: 'tracker', re: /\b(tracker|track(?:ing|er)|status page|progress tracker|compatibility database|live status)\b/i, reason: 'Describes tracking or status information rather than a runtime', confidence: 0.93 },
  { type: 'archive', re: /\b(archive|archived|mirror|collection|repository of repos|project index|catalogue|catalog)\b/i, reason: 'Describes an archive or collection rather than one runtime', confidence: 0.92 },
  { type: 'documentation', re: /\b(documentation|docs|guide|wiki|research notes|information about|reference list)\b/i, reason: 'Appears to be documentation or reference material', confidence: 0.84 },
  { type: 'runtime_candidate', re: /\b(port|recompil(?:e|ation|ed)|runtime|native (?:pc|windows)|renderer|engine|build(?:ing)? for (?:pc|windows)|pc version)\b/i, reason: 'Contains language associated with a PC port, recompilation, or runtime', confidence: 0.78 }
];

export function classifyCandidate(repo = {}) {
  const name = String(repo.repository_name ?? repo.full_name ?? '').replaceAll('/', ' ');
  const description = String(repo.description ?? '');
  const text = `${name} ${description}`.trim();
  for (const item of patterns) {
    if (item.re.test(text)) return { candidate_type: item.type, classification_reason: item.reason, classification_confidence: item.confidence };
  }
  if (/\b(gta\s*vi|gta\s*6|gta6|grand theft auto vi)\b/i.test(text)) {
    return { candidate_type: 'unknown', classification_reason: 'GTA VI related, but repository purpose is not clear from its name or description', classification_confidence: 0.48 };
  }
  return { candidate_type: 'unrelated', classification_reason: 'No clear GTA VI PC project signal in repository name or description', classification_confidence: 0.72 };
}

export function normalizeDescription(description = '') {
  return String(description).toLowerCase()
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function descriptionTokens(description = '') {
  return normalizeDescription(description)
    .split(' ')
    .filter(token => token.length > 2 && !['the', 'and', 'for', 'with', 'from', 'this', 'that', 'are'].includes(token));
}

function tokenSimilarity(a, b) {
  const left = new Set(descriptionTokens(a));
  const right = new Set(descriptionTokens(b));
  if (left.size < 7 || right.size < 7) return 0;
  let intersection = 0;
  for (const token of left) if (right.has(token)) intersection++;
  return intersection / (left.size + right.size - intersection);
}

export function addDuplicateGroups(rows) {
  // Similarity hints only: never remove, merge, approve, or publish a candidate.
  // Union-find keeps transitive near-duplicate descriptions in one review group.
  const parent = rows.map((_, index) => index);
  const find = index => {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]];
      index = parent[index];
    }
    return index;
  };
  const join = (a, b) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent[rb] = ra;
  };

  const normalized = rows.map(row => normalizeDescription(row.description));
  for (let i = 0; i < rows.length; i++) {
    if (normalized[i].length < 40 || descriptionTokens(normalized[i]).length < 7) continue;
    for (let j = i + 1; j < rows.length; j++) {
      if (normalized[j].length < 40 || descriptionTokens(normalized[j]).length < 7) continue;
      if (normalized[i] === normalized[j] || tokenSimilarity(normalized[i], normalized[j]) >= 0.80) join(i, j);
    }
  }

  const groups = new Map();
  rows.forEach((row, index) => {
    const root = find(index);
    const list = groups.get(root) ?? [];
    list.push(index);
    groups.set(root, list);
  });

  for (const indexes of groups.values()) {
    if (indexes.length < 2) continue;
    const fingerprints = indexes.map(index => normalized[index]).sort();
    const seed = fingerprints[0];
    const digest = createHash('sha256').update(seed).digest('hex').slice(0, 12);
    const exact = new Set(fingerprints).size === 1;
    for (const index of indexes) {
      rows[index].duplicate_group = `desc-${digest}`;
      rows[index].duplicate_count = indexes.length;
      rows[index].duplicate_reason = exact
        ? 'Exact normalized description match; possible copied description or shared project family. Review repository contents before merging.'
        : 'Near-identical normalized descriptions (token Jaccard similarity at least 0.80); possible copied description or shared project family. Review repository contents before merging.';
    }
  }
  return rows;
}

export function enrichCandidates(rows) {
  for (const row of rows) {
    Object.assign(row, classifyCandidate(row));
    row.duplicate_group = null;
    row.duplicate_count = 1;
    row.duplicate_reason = null;
  }
  return addDuplicateGroups(rows);
}


// Build a stable PostgREST payload: every row in a bulk upsert must have the same keys.
export function toCandidateUpsertRow(row = {}) {
  const stars = Number(row.stars ?? 0);
  const confidence = row.classification_confidence == null ? null : Number(row.classification_confidence);
  return {
    repository_url: row.repository_url ?? null,
    repository_name: row.repository_name ?? row.full_name ?? 'Unknown repository',
    description: row.description ?? null,
    stars: Number.isFinite(stars) ? stars : 0,
    pushed_at: row.pushed_at ?? null,
    discovered_from: row.discovered_from ?? 'Existing candidate queue',
    review_status: row.review_status ?? 'needs_review',
    last_seen_at: row.last_seen_at ?? new Date().toISOString(),
    candidate_type: row.candidate_type ?? 'unknown',
    classification_reason: row.classification_reason ?? null,
    classification_confidence: Number.isFinite(confidence) ? confidence : null,
    duplicate_group: row.duplicate_group ?? null,
    duplicate_count: Number.isInteger(Number(row.duplicate_count)) ? Number(row.duplicate_count) : 1,
    duplicate_reason: row.duplicate_reason ?? null
  };
}
