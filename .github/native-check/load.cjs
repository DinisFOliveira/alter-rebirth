/** Runs the app's own logic (src/features) in Node, from the project's folder: `load('store')`. */
const fs = require('node:fs');
const path = require('node:path');
const babel = require('@babel/core');

const root = process.cwd();
const cache = {};
// Whatever isn't the app's own logic (React Native, Expo) is something that does nothing.
const nothing = new Proxy(function () {}, { get: (_, key) => (key === '__esModule' ? false : key === Symbol.toPrimitive ? () => '' : nothing), apply: () => nothing, construct: () => nothing });

function open(wanted) {
  const file = ['', '.js', '.tsx'].map((end) => wanted + end).find((f) => fs.existsSync(f) && fs.statSync(f).isFile());
  if (!file || !/\.(js|tsx)$/.test(file)) return 1;
  if (cache[file]) return cache[file].exports;
  const module = (cache[file] = { exports: {} });
  const { code } = babel.transformSync(fs.readFileSync(file, 'utf8'), { filename: file, babelrc: false, configFile: false, presets: ['babel-preset-expo'], caller: { name: 'metro', platform: 'ios', bundler: 'metro' } });
  const own = (name) => (name.startsWith('.') ? open(path.join(path.dirname(file), name)) : /^(react$|react\/|@babel\/runtime)/.test(name) ? require(name) : nothing);
  const extra = file.endsWith('store.js') ? '\nexports.migrateForTests = migrate;' : '';
  new Function('require', 'module', 'exports', 'process', '__DEV__', code + extra)(own, module, module.exports, { env: { NODE_ENV: 'production', EXPO_OS: 'ios' } }, false);
  return module.exports;
}

module.exports = (name) => open(path.join(root, 'src/features', name));
