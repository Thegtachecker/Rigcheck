"use strict";

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function safeHttpsUrl(value) {
  try {
    const url = new URL(String(value ?? ''));
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function renderProjectSources(sources) {
  const links = (sources || []).map(source => {
    const url = safeHttpsUrl(source.source_url);
    if (!url) return '';
    const name = escapeHTML(source.source_name || 'Project source');
    const type = escapeHTML(String(source.source_type || 'source').replaceAll('_', ' '));
    return `<li><a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${name}</a> <span class="small">· ${type}</span></li>`;
  }).filter(Boolean);
  return links.length ? `<div class="projectSources"><b>Tracked sources</b><ul>${links.join('')}</ul></div>` : '<p class="small">No public sources have been verified for this project yet.</p>';
}

function renderProjectUpdates(updates) {
  const visible = (updates || []).filter(update => update.published === true && safeHttpsUrl(update.source_url))
    .sort((a, b) => new Date(b.source_published_at || b.discovered_at || 0) - new Date(a.source_published_at || a.discovered_at || 0))
    .slice(0, 3);
  if (!visible.length) return '<p class="small">No verified public updates are available yet.</p>';
  return `<div class="projectUpdates"><b>Recent updates</b>${visible.map(update => {
    const url = escapeHTML(safeHttpsUrl(update.source_url));
    const headline = escapeHTML(update.headline || 'Project update');
    const dateValue = update.source_published_at || update.discovered_at;
    const date = dateValue && Number.isFinite(new Date(dateValue).getTime()) ? new Date(dateValue).toLocaleDateString() : 'Date unavailable';
    return `<p><a href="${url}" target="_blank" rel="noopener noreferrer">${headline}</a><span class="small"> · ${escapeHTML(date)}</span></p>`;
  }).join('')}</div>`;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { escapeHTML, safeHttpsUrl, renderProjectSources, renderProjectUpdates };
if (typeof window !== 'undefined') window.RigCheckProjectInfo = { escapeHTML, safeHttpsUrl, renderProjectSources, renderProjectUpdates };
