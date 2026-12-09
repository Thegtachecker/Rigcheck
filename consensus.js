'use strict';

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Calculate a robust community consensus from already-matched, approved reports.
 * This is an outlier flagger, not a fraud detector. Never delete flagged reports.
 */
function calculateConsensus(rows, minimumReports = 5) {
  const valid = (rows || []).filter(row => {
    const fps = Number(row.average_fps);
    return Number.isFinite(fps) && fps > 0 && fps <= 1000;
  });

  if (valid.length < minimumReports) {
    return {
      status: 'limited-data',
      reportCount: valid.length,
      included: valid,
      flagged: 0
    };
  }

  const values = valid.map(row => Number(row.average_fps));
  const center = median(values);
  const deviations = values.map(value => Math.abs(value - center));
  const mad = median(deviations);

  // The minimum tolerance avoids flagging tiny, normal measurement variation.
  const tolerance = Math.max(3, center * 0.15, mad * 3.5 * 1.4826);
  const included = valid.filter(row =>
    Math.abs(Number(row.average_fps) - center) <= tolerance
  );
  const flaggedRows = valid.filter(row =>
    Math.abs(Number(row.average_fps) - center) > tolerance
  );

  if (included.length < minimumReports) {
    return {
      status: 'inconsistent',
      reportCount: valid.length,
      included,
      flagged: flaggedRows.length,
      flaggedRows
    };
  }

  const acceptedFPS = included.map(row => Number(row.average_fps));
  const lows = included
    .map(row => Number(row.one_percent_low_fps))
    .filter(value => Number.isFinite(value) && value > 0);

  return {
    status: 'consensus',
    fps: Math.round(median(acceptedFPS)),
    low: lows.length >= minimumReports ? Math.round(median(lows)) : null,
    included,
    flagged: flaggedRows.length,
    flaggedRows,
    min: Math.min(...acceptedFPS),
    max: Math.max(...acceptedFPS),
    reportCount: valid.length
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { median, calculateConsensus };
}
if (typeof window !== 'undefined') {
  window.RigCheckConsensus = { median, calculateConsensus };
}
