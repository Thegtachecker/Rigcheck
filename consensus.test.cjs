'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateConsensus, median } = require('../consensus.js');

const reports = values => values.map((fps, index) => ({
  average_fps: fps,
  one_percent_low_fps: fps * 0.65,
  cpu_model: `Test CPU ${index}`,
  ram_gb: 16
}));

test('median handles odd and even sample sizes', () => {
  assert.equal(median([9, 1, 5]), 5);
  assert.equal(median([1, 3, 5, 7]), 4);
});

test('does not claim consensus with fewer than five reports', () => {
  const result = calculateConsensus(reports([40, 41, 42, 43]));
  assert.equal(result.status, 'limited-data');
  assert.equal(result.reportCount, 4);
});

test('majority cluster dominates a single extreme result', () => {
  const result = calculateConsensus(reports([40, 41, 42, 43, 44, 120]));
  assert.equal(result.status, 'consensus');
  assert.equal(result.fps, 42);
  assert.equal(result.flagged, 1);
  assert.equal(result.included.length, 5);
});

test('does not discard ordinary small differences', () => {
  const result = calculateConsensus(reports([40, 41, 42, 43, 44]));
  assert.equal(result.status, 'consensus');
  assert.equal(result.flagged, 0);
});

test('does not produce consensus when fewer than five reports fit the cluster', () => {
  const result = calculateConsensus(reports([10, 10, 10, 100, 100]));
  assert.equal(result.status, 'inconsistent');
});

test('calculates 1% low only when at least five included reports provide it', () => {
  const result = calculateConsensus([
    ...reports([40, 41, 42, 43, 44]),
    { average_fps: 120, one_percent_low_fps: null }
  ]);
  assert.equal(result.status, 'consensus');
  assert.equal(result.low, Math.round(27.3));
});
