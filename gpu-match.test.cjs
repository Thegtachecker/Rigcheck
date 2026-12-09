const test=require('node:test');
const assert=require('node:assert/strict');
const {normalizeGpuName,gpuNamesMatch}=require('../gpu-match.js');
test('removes vendor branding and punctuation',()=>{
  assert.equal(normalizeGpuName('AMD Radeon RX 6800 XT'),'rx 6800 xt');
  assert.equal(normalizeGpuName('NVIDIA GeForce RTX 4070'),'rtx 4070');
});
test('matches equivalent vendor-prefixed names',()=>{
  assert.equal(gpuNamesMatch('AMD Radeon RX 6800 XT','RX 6800 XT'),true);
  assert.equal(gpuNamesMatch('NVIDIA GeForce RTX 4070','RTX-4070'),true);
});
test('does not merge different GPU tiers or models',()=>{
  assert.equal(gpuNamesMatch('RTX 4070','RTX 4070 Ti'),false);
  assert.equal(gpuNamesMatch('RX 6800','RX 6800 XT'),false);
  assert.equal(gpuNamesMatch('RTX 4070','RTX 4080'),false);
});
test('does not match blank names',()=>{
  assert.equal(gpuNamesMatch('','RTX 4070'),false);
});
