/**
 * node .github/native-check/seed.cjs <the app's data folder> <bundle id>: the made-up data of demo.js where
 * AsyncStorage keeps it on the iPhone, for an app built as it goes to the App Store, which has no made-up data.
 */
const fs = require('node:fs');
const path = require('node:path');
const load = require('./load.cjs');

const { migrateForTests } = load('store');
const { demoState } = load('demo');
const [, , data, bundle] = process.argv;
const folder = path.join(data, 'Library/Application Support', bundle, 'RCTAsyncLocalStorage_V1');
const state = { ...demoState(migrateForTests, 'check', new Date(), 7), demo: null };
// BLUR=1: with the wallet blurred.
if (process.env.BLUR) state.prefs = { ...state.prefs, hideMoney: true, moneyView: 'wallet' };
fs.mkdirSync(folder, { recursive: true });
fs.writeFileSync(path.join(folder, 'manifest.json'), JSON.stringify({ 'alter-rebirth-state-v2': JSON.stringify(state) }));
