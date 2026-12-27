/** Protects progress photos: which two are compared, that a day keeps one of each pose, and that nothing about them is saved with your data. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');
const app = createApp();
const { shiftDay } = app.dates;
const { apart, comparePose, nextPose, photoName, photosIn, replaced, weightAround } = app.feature('photoDays');
const today = '2026-12-26';
const ago = (n) => shiftDay(today, -n);
const names = (days, pose = 'front') => days.map((n, i) => photoName(ago(n), pose, 1000 + i));

test('only files with a day and a pose are photos, and the last one taken in a day counts', () => {
  const list = photosIn(['.DS_Store', '2026-12-26-front-5.jpg', '2026-12-26-front-9.jpg', '2026-12-01-side-2.jpg', '2026-12-26-legs-1.jpg']);
  assert.deepEqual(list.map((p) => p.name), ['2026-12-01-side-2.jpg', '2026-12-26-front-9.jpg']);
  assert.deepEqual(replaced(['2026-12-26-front-5.jpg', '2026-12-26-side-5.jpg'], today, 'front'), ['2026-12-26-front-5.jpg']);
});

test('the last photo is compared with one from eight weeks before, or the first, or the one you pick', () => {
  const old = photosIn(names([100, 70, 40, 7, 0]));
  assert.equal(comparePose(old, 'front').after.day, today);
  assert.equal(comparePose(old, 'front').before.day, ago(70));
  assert.equal(comparePose(old, 'front', old[3].name).before.day, ago(7));
  assert.equal(comparePose(old, 'front', 'deleted.jpg').before.day, ago(70));
  assert.equal(comparePose(photosIn(names([20, 0])), 'front').before.day, ago(20));
  assert.equal(comparePose(photosIn(names([0])), 'front').before, null);
  assert.equal(comparePose(old, 'side'), null);
});

test('the camera goes on to the pose that is missing today', () => {
  assert.equal(nextPose([], today), 'front');
  assert.equal(nextPose(photosIn(names([0])), today), 'side');
  assert.equal(nextPose(photosIn([...names([0]), ...names([0], 'side'), ...names([0], 'back')]), today), null);
  // Who only ever takes their face isn't asked for the rest.
  assert.equal(nextPose(photosIn(names([30], 'face')), today), 'face');
});

test('what is said under them', () => {
  assert.deepEqual([apart(ago(1), today), apart(ago(56), today), apart(ago(180), today), apart(ago(800), today)], ['1 day', '8 weeks', '6 months', '2 years']);
  assert.equal(weightAround({ [ago(3)]: 72.4, [ago(20)]: 71 }, ago(1)), 72.4);
  assert.equal(weightAround({ [ago(20)]: 71 }, today), null);
});

test('taking one ticks the habit, and your data says nothing about the photo', () => {
  const store = app.storeWith({ habits: [{ id: 'p', name: 'Progress photo', emoji: '📸', stat: 'discipline', xp: 10, per: 'week' }], completions: {} });
  const before = JSON.stringify(store.state);
  store.do.photoTaken(today);
  assert.deepEqual(store.state.completions[today], ['p']);
  store.do.photoTaken(today);
  assert.deepEqual(store.state.completions[today], ['p']);
  assert.equal(JSON.stringify({ ...store.state, completions: JSON.parse(before).completions, tickedAt: JSON.parse(before).tickedAt }), before);
});
