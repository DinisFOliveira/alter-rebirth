/** Protects what is saved on the phone: a locked phone waits, a broken file falls back to the copy, and nothing is ever thrown away. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { createApp } = require('./harness.cjs');

const disk = {};
const phone = { locked: 0, full: false };
const storage = {
  getItem: async (key) => {
    if (phone.locked > 0) {
      phone.locked--;
      throw new Error('locked');
    }
    return disk[key] ?? null;
  },
  setItem: async (key, value) => {
    if (phone.full) throw new Error('full');
    disk[key] = value;
  },
  removeItem: async (key) => {
    delete disk[key];
  },
};
const app = createApp({ mocks: { '@react-native-async-storage/async-storage': { default: storage } } });
const { feature } = app;
const saved = feature('saved');
const backup = feature('backup');
const { dayKey } = app.dates;

const KEY = 'alter-rebirth-state-v2';
const migrate = (x) => {
  if (!Array.isArray(x.habits)) throw new Error('bad');
  return { ...x, v: 2 };
};
test('from a new phone to a broken file', async () => {
  assert.deepEqual(await saved.loadSaved(migrate), { state: null, from: 'new' });
  await saved.save({ habits: [1], n: 1 });
  let loaded = await saved.loadSaved(migrate);
  assert.deepEqual([loaded.from, loaded.state.n, loaded.state.v], ['saved', 1, 2]);
  await saved.keepCopy(loaded.text);
  assert.equal(await saved.copyDay(), dayKey());
  await saved.save({ habits: [1], n: 2 });
  await saved.keepCopy(disk[KEY]);
  assert.equal(JSON.parse(disk[KEY + '-copy']).n, 1, 'one a day');
  disk[KEY + '-copy-day'] = '2026-12-22';
  phone.locked = 3;
  loaded = await saved.loadSaved(migrate);
  assert.deepEqual([loaded.from, loaded.state.n], ['saved', 2], 'locked phone: waits instead of starting over');
  const whole = disk[KEY];
  disk[KEY] = whole.slice(0, 9);
  loaded = await saved.loadSaved(migrate);
  assert.deepEqual([loaded.from, loaded.state.n, loaded.day], ['copy', 1, '2026-12-22']);
  assert.equal(await saved.readUnread(), whole.slice(0, 9));
  disk[KEY] = whole;
  loaded = await saved.loadSaved((x) => {
    if (x.n === 2) throw new Error('update bug');
    return x;
  });
  assert.deepEqual([loaded.from, loaded.state.n], ['copy', 1]);
  assert.equal(await saved.readUnread(), whole, 'nothing thrown away');
  delete disk[KEY + '-copy'];
  disk[KEY] = '{';
  assert.deepEqual(await saved.loadSaved(migrate), { state: null, from: 'lost' });
  assert.equal(await saved.readUnread(), '{');
  disk[KEY] = whole;
  disk[KEY + '-copy'] = '{"habits":[],"n":1}';
  await saved.goBackToCopy();
  assert.equal(JSON.parse(disk[KEY]).n, 1);
  assert.equal(await saved.readUnread(), whole);
  disk[KEY + '-copy-day'] = '2026-12-01';
  phone.full = true;
  await saved.keepCopy('x');
  await saved.save({ habits: [] });
  assert.equal(JSON.parse(disk[KEY]).n, 1);
  phone.full = false;
  await saved.forgetCopies();
  assert.deepEqual(Object.keys(disk), [KEY]);
  assert.equal(await saved.copyDay(), null);
  // The day's copy is made a little after the app opens: erased before that, what it had read isn't kept.
  await saved.keepCopy(whole);
  assert.deepEqual(Object.keys(disk), [KEY]);
});

test('going back to the copy when the app is what broke: going back again brings the latest', async () => {
  const [yesterday, latest] = [{ habits: [1], n: 1 }, { habits: [1], n: 2 }];
  for (const key of Object.keys(disk)) delete disk[key];
  Object.assign(disk, { [KEY]: JSON.stringify(latest), [KEY + '-copy']: JSON.stringify(yesterday), [KEY + '-copy-day']: '2026-12-22' });
  await saved.goBackToCopy();
  // It opens, is brought up to date and saved, and breaks again.
  const { state } = await saved.loadSaved(migrate);
  assert.equal(state.n, 1);
  await saved.save(state);
  await saved.keepCopy(disk[KEY]);
  assert.equal(await saved.copyDay(), dayKey(), 'the day to go back to is the latest one');
  await saved.goBackToCopy();
  assert.equal((await saved.loadSaved(migrate)).state.n, 2, 'nothing you logged is gone');
  await saved.goBackToCopy();
  assert.equal((await saved.loadSaved(migrate)).state.n, 1);
});

test('restored on a new phone, the backup you came from counts as the last one', async () => {
  let file = null;
  const phone = createApp({
    mocks: {
      'expo-file-system': { Paths: {}, File: class { create() {} write(text) { file = text; } } },
      'expo-sharing': { isAvailableAsync: async () => true, shareAsync: async () => {} },
    },
  });
  const old = phone.store.makeDefaultState();
  await phone.feature('backup').shareBackup({ ...old, completions: { '2026-12-01': [], '2026-12-02': [], '2026-12-03': [], '2026-12-04': [] } });
  const { state } = phone.feature('backup').readBackup(file);
  const restored = phone.act(old, 'restoreBackup', state);
  assert.equal(phone.feature('BackupCard').wantsBackup(restored), false);
});

test('a backup reads back as it was', () => {
  const person = { habits: [{ id: 1, name: 'É "x"' }], completions: {}, money: { told: { a: 1 } }, quits: [{ kept: 3 }] };
  assert.deepEqual(backup.readBackup(backup.makeBackup(person)).state, person);
  assert.ok(backup.readBackup('{}').error);
});

test('with the phone full halfway through going back, the copy is still there', async () => {
  const [yesterday, latest] = ['{"habits":[1],"n":1}', '{"habits":[1],"n":2}'];
  const write = storage.setItem;
  for (const room of [0, 1, 2, 3]) {
    for (const key of Object.keys(disk)) delete disk[key];
    Object.assign(disk, { [KEY]: latest, [KEY + '-copy']: yesterday, [KEY + '-copy-day']: '2026-12-22' });
    let left = room;
    storage.setItem = async (key, value) => {
      if (!left) throw new Error('full');
      left -= 1;
      disk[key] = value;
    };
    await saved.goBackToCopy().catch(() => {});
    assert.ok(Object.values(disk).includes(yesterday) && Object.values(disk).includes(latest), `room for ${room}`);
  }
  storage.setItem = write;
});
