/** Protects the Apple Health page: it lists exactly what the app reads and saves, and its made-up readings make sense at any hour. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp, readSource } = require('./harness.cjs');

const app = createApp();
const { feature } = app;
const { healthSample } = feature('healthSample');
const healthData = feature('healthData');

test('the last day saved', () => {
  assert.equal(healthData.lastSaved(undefined), null);
  assert.equal(healthData.lastSaved({}), null);
  assert.equal(healthData.lastSaved({ '2026-12-20': 'x', '2026-12-23': 'x', '2026-12-24': '' }), '2026-12-23');
});

test('the page and the code list the same things', () => {
  const page = readSource('src/features/HealthSheet.js');
  const health = readSource('src/features/health.js');
  const listed = (n) =>
    [...page.match(new RegExp('const ' + n + ' = \\[([\\s\\S]*?)\\n\\];'))[1].matchAll(/\['(\w+)'/g)].map((m) => m[1]).sort();
  assert.deepEqual(listed('WRITES'), [...health.match(/sent: \{ (food.*?) \}, \/\//)[1].matchAll(/(\w+): \{/g)].map((m) => m[1]).sort());
  assert.deepEqual(listed('READS'), [...readSource('src/features/healthData.js').matchAll(/put\('(\w+)'/g)].map((m) => m[1]).sort());
  for (const hour of [0, 6, 12, 23]) {
    const now = new Date(2026, 11, 24, hour, 30);
    const sample = healthSample(now);
    for (const k in sample.last) {
      assert.ok(sample.last[k].at <= now.getTime(), k + hour);
      assert.ok(healthData.whenCame(sample.last[k].at, now));
    }
    assert.ok(listed('READS').includes(Object.keys(sample.last)[0]));
    for (const k of Object.keys(sample.sent)) assert.ok(listed('WRITES').includes(k));
  }
});
