const test = require('node:test');
const assert = require('node:assert/strict');
const { validPublisher, validSlot, initializeAds } = require('../ads.js');

test('publisher and slot identifiers must match provider formats', () => {
  assert.equal(validPublisher('ca-pub-1234567890123456'), true);
  assert.equal(validPublisher('ca-pub-placeholder'), false);
  assert.equal(validSlot('1234567890'), true);
  assert.equal(validSlot('slot-id'), false);
});

test('ads stay disabled until real publisher and slot identifiers are configured', () => {
  assert.equal(initializeAds({ client: '', slots: { top: '' } }, {}, {}), 0);
  assert.equal(initializeAds({ client: 'ca-pub-1234567890123456', slots: { top: 'not-a-slot' } }, {}, {}), 0);
});

test('valid configuration creates a loader and one ad unit per configured slot', () => {
  const slots = { top: { dataset: {}, hidden: true, appendChild(node) { this.ad = node; } } };
  const scripts = [];
  const head = { appendChild(node) { scripts.push(node); } };
  const doc = {
    head,
    querySelector(selector) {
      if (selector === 'script[data-rigcheck-ads-loader]') return null;
      if (selector.includes('top')) return slots.top;
      return null;
    },
    createElement(tag) { return { tag, dataset: {}, style: {} }; }
  };
  const win = { adsbygoogle: [] };
  const count = initializeAds({ client: 'ca-pub-1234567890123456', slots: { top: '1234567890' } }, doc, win);
  assert.equal(count, 1);
  assert.equal(scripts.length, 1);
  assert.equal(slots.top.hidden, false);
  assert.equal(slots.top.ad.dataset.adSlot, '1234567890');
  assert.equal(win.adsbygoogle.length, 1);
});
