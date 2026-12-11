"use strict";

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

// RigCheck intentionally displays no external repository, build, download, or project-file links.
function safeHttpsUrl() {
  return null;
}

function renderProjectSources() {
  return '<p class="small">External project, repository, build, and download links are not provided on RigCheck.</p>';
}

function renderProjectUpdates() {
  return '<p class="small">External project and build links are not provided on RigCheck.</p>';
}

if (typeof module !== 'undefined' && module.exports) module.exports = { escapeHTML, safeHttpsUrl, renderProjectSources, renderProjectUpdates };
if (typeof window !== 'undefined') window.RigCheckProjectInfo = { escapeHTML, safeHttpsUrl, renderProjectSources, renderProjectUpdates };
