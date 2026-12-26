/** What the app has saved: saved(<the app's data folder>, <bundle id>) gives its state. */
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const KEY = 'alter-rebirth-state-v2';

module.exports = (data, bundle) => {
  const folder = path.join(data, 'Library/Application Support', bundle, 'RCTAsyncLocalStorage_V1');
  // AsyncStorage keeps what is long in a file of its own.
  return JSON.parse(JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json'), 'utf8'))[KEY] ?? fs.readFileSync(path.join(folder, createHash('md5').update(KEY).digest('hex')), 'utf8'));
};
