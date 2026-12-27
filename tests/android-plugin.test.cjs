/** Protects what plugins/with-android.js puts in the Android project: timers that ring on time, on Android 12 too. */
const assert = require('node:assert/strict');
const test = require('node:test');
const { inRoot, readSource } = require('./harness.cjs');

test('exact alarms are asked for on every Android that wants to be asked', async () => {
  const made = require(inRoot('plugins/with-android.js'))({ name: 'x', slug: 'x', android: { package: 'com.a.b' }, _internal: { projectRoot: inRoot('.') } });
  const manifest = { $: {}, application: [{ $: { 'android:name': '.MainApplication' } }] };
  const { modResults } = await made.mods.android.manifest({ ...made, modRequest: { projectRoot: inRoot('.'), modName: 'manifest', platform: 'android' }, modResults: { manifest } });
  const asked = Object.fromEntries((modResults.manifest['uses-permission'] || []).map(({ $ }) => [$['android:name'], $['android:maxSdkVersion']]));
  // 12 only knows this one, and 13 and later only need the other, which is in app.json.
  assert.equal(asked['android.permission.SCHEDULE_EXACT_ALARM'], '32');
  assert.ok(JSON.parse(readSource('app.json')).expo.android.permissions.includes('android.permission.USE_EXACT_ALARM'));
});
