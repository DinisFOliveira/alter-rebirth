/**
 * Only for the emulator, before it is built: somebody has to put data in Health Connect for the app to read, and here that is
 * the app itself. It gets a receiver that writes, leave to write, and counts what it wrote as somebody else's.
 * The app for phones is built without any of this.
 */
const fs = require('node:fs');
const path = require('node:path');

const main = path.join('modules', 'alter-health', 'android', 'src', 'main');
const code = path.join(main, 'java', 'expo', 'modules', 'alterhealth');
const change = (file, from, to) => {
  const text = fs.readFileSync(file, 'utf8');
  if (text.split(from).length !== 2) throw new Error(`${file} changed: ${from}`);
  fs.writeFileSync(file, text.replace(from, () => to));
};

fs.copyFileSync(path.join(__dirname, 'SampleReceiver.kt'), path.join(code, 'SampleReceiver.kt'));
change(path.join(code, 'AlterHealthModule.kt'), 'record.metadata.dataOrigin.packageName == mine', 'record.metadata.dataOrigin.packageName == "$mine.nobody"');
const manifest = path.join(main, 'AndroidManifest.xml');
const writes = ['STEPS', 'SLEEP', 'WEIGHT', 'BODY_FAT', 'HYDRATION', 'EXERCISE', 'ACTIVE_CALORIES_BURNED'];
change(manifest, '  <queries>', `${writes.map((kind) => `  <uses-permission android:name="android.permission.health.WRITE_${kind}" />\n`).join('')}\n  <queries>`);
change(manifest, '  <application>', '  <application>\n    <receiver android:name=".SampleReceiver" android:exported="true" />');
