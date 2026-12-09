'use strict';

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function summarizeHardware(rows, key) {
  const groups = new Map();
  for (const row of rows || []) {
    const label = String(row[key] ?? 'Not reported').trim() || 'Not reported';
    const fps = Number(row.average_fps);
    if (!Number.isFinite(fps) || fps <= 0) continue;
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(fps);
  }
  return [...groups.entries()]
    .map(([label, values]) => ({ label, count: values.length, median: median(values) }))
    .sort((a, b) => b.count - a.count || b.median - a.median);
}

function hardwareBreakdown(rows) {
  return {
    cpu: summarizeHardware(rows, 'cpu_model'),
    ram: summarizeHardware(rows, 'ram_gb').map(group => ({ ...group, label: `${group.label} GB` }))
  };
}

if (typeof module !== 'undefined' && module.exports) module.exports = { median, summarizeHardware, hardwareBreakdown };
if (typeof window !== 'undefined') window.RigCheckHardwareSummary = { median, summarizeHardware, hardwareBreakdown };
