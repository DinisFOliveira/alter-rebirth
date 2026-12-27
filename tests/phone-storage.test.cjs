// What the app saves on Android, where one long value can't be read back: phoneStorage.android.js keeps it in parts.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('./harness.cjs');

const STORAGE = '@react-native-async-storage/async-storage';
/** A phone that can write any value and read none of more than `most` letters, like Android's. */
function android(most = 1000000) {
  const kept = new Map();
  const readable = (key) => {
    const value = kept.get(key) ?? null;
    if (value && value.length > most) throw new Error('Row too big to fit into CursorWindow');
    return value;
  };
  return {
    kept,
    default: {
      getItem: async (key) => readable(key),
      setItem: async (key, value) => void kept.set(key, value),
      multiGet: async (keys) => keys.map((key) => [key, readable(key)]),
      multiSet: async (pairs) => pairs.forEach(([key, value]) => kept.set(key, value)),
      multiRemove: async (keys) => keys.forEach((key) => kept.delete(key)),
    },
  };
}
const open = (phone) => createApp({ mocks: { [STORAGE]: { __esModule: true, default: phone.default } } }).feature('phoneStorage.android');

test('years of data are read back as they were written', async () => {
  const phone = android();
  const { default: storage } = open(phone);
  const text = JSON.stringify({ journal: 'A long day 🙂 '.repeat(300000) });
  await storage.setItem('data', text);
  assert.ok([...phone.kept.values()].every((value) => value.length <= 400000));
  assert.equal(await storage.getItem('data'), text);
});

test('a short value stays as it is, and what an older version saved still opens', async () => {
  const phone = android();
  const { default: storage } = open(phone);
  phone.kept.set('data', '{"old":true}');
  assert.equal(await storage.getItem('data'), '{"old":true}');
  await storage.setItem('data', '{"new":true}');
  assert.deepEqual([...phone.kept], [['data', '{"new":true}']]);
  assert.equal(await storage.getItem('nothing'), null);
});

test('data that shrinks or goes leaves no parts behind', async () => {
  const phone = android();
  const { default: storage } = open(phone);
  await storage.setItem('data', 'x'.repeat(1500000));
  assert.equal(phone.kept.size, 5);
  await storage.setItem('data', 'y'.repeat(500000));
  assert.equal(phone.kept.size, 3);
  assert.equal(await storage.getItem('data'), 'y'.repeat(500000));
  await storage.setItem('data', 'short');
  assert.deepEqual([...phone.kept], [['data', 'short']]);
  await storage.setItem('data', 'z'.repeat(900000));
  await storage.removeItem('data');
  assert.equal(phone.kept.size, 0);
});

test('an emoji is never cut in half', () => {
  const { cut } = open(android());
  const text = 'ab🙂cd🙂🙂e';
  for (let size = 2; size < 9; size += 1) {
    const parts = cut(text, size);
    assert.equal(parts.join(''), text);
    assert.ok(parts.every((part) => part.isWellFormed()), `cut every ${size}`);
  }
});

test('saves that come together leave the last one whole', async () => {
  const phone = android();
  const { default: storage } = open(phone);
  await storage.setItem('data', 'a'.repeat(1900000));
  const longer = 'c'.repeat(1700000);
  await Promise.all([storage.setItem('data', 'b'.repeat(900000)), storage.setItem('data', longer)]);
  assert.equal(await storage.getItem('data'), longer);
});

test('a newer version is one with a higher number, and only when both are known', () => {
  const { isNewer } = createApp().feature('phone');
  assert.deepEqual([isNewer('6', 7), isNewer('7', 7), isNewer('8', 7), isNewer(null, 7), isNewer('6', 0), isNewer('6', NaN)], [true, false, false, false, false, false]);
});
