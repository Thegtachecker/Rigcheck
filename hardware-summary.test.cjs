'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeHardware, hardwareBreakdown } = require('../hardware-summary.js');

test('summarizes CPU groups by median and sample count', () => {
  const rows = [
    { cpu_model: 'CPU A', average_fps: 50 },
    { cpu_model: 'CPU A', average_fps: 60 },
    { cpu_model: 'CPU A', average_fps: 70 },
    { cpu_model: 'CPU B', average_fps: 100 }
  ];
  assert.deepEqual(summarizeHardware(rows, 'cpu_model'), [
    { label: 'CPU A', count: 3, median: 60 },
    { label: 'CPU B', count: 1, median: 100 }
  ]);
});

test('keeps RAM capacities distinct and labels them in GB', () => {
  const result = hardwareBreakdown([
    { ram_gb: 16, cpu_model: 'CPU A', average_fps: 55 },
    { ram_gb: 32, cpu_model: 'CPU A', average_fps: 65 }
  ]);
  assert.deepEqual(result.ram.map(x => x.label), ['32 GB', '16 GB']);
});

test('ignores invalid FPS values and labels missing hardware', () => {
  const result = summarizeHardware([{ average_fps: 0 }, { average_fps: 42 }], 'cpu_model');
  assert.deepEqual(result, [{ label: 'Not reported', count: 1, median: 42 }]);
});
