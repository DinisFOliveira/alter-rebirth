/** Protects the code from itself: no import cycles, no import of a name that isn't there, and no file that nothing uses. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { hasFile, inRoot, readSource } = require('./harness.cjs');

const filesIn = (folder) =>
  fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(folder, entry.name);
    return entry.isDirectory() ? filesIn(file) : /\.(js|tsx?)$/.test(entry.name) ? [file] : [];
  });
const SRC = inRoot('src');
const sources = new Map(filesIn(SRC).map((file) => [file, fs.readFileSync(file, 'utf8')]));
const short = (file) => path.relative(SRC, file).replaceAll('\\', '/');
const VERSIONS = ['', '.js', '.tsx', '.ts', '.ios.js', '.web.js', '.android.js', '/index.js'];
/** The files an import can mean: one for iPhone and another for the web, when there are both. */
const filesFor = (from, name) => {
  if (!/^(\.|@\/)/.test(name)) return [];
  const base = name.startsWith('@/') ? path.join(SRC, name.slice(2)) : path.join(path.dirname(from), name);
  return VERSIONS.map((end) => path.normalize(base + end)).filter((file) => sources.has(file));
};

test('no import cycles', () => {
  const imports = new Map();
  for (const [file, text] of sources) {
    const names = [...text.matchAll(/^(?:import|export)[^;]*?from '([^']+)'/gm)].map((found) => found[1]);
    imports.set(file, names.flatMap((name) => filesFor(file, name).slice(0, 1)));
  }
  const cycles = new Set();
  const done = new Set();
  const way = [];
  const follow = (file) => {
    way.push(file);
    for (const next of imports.get(file)) {
      if (way.includes(next)) cycles.add([...way.slice(way.indexOf(next)), next].map(short).join(' > '));
      else if (!done.has(next)) follow(next);
    }
    way.pop();
    done.add(file);
  };
  for (const file of imports.keys()) if (!done.has(file)) follow(file);
  assert.deepEqual([...cycles], []);
});

const namesIn = (list) => list.split(',').map((name) => name.trim().replace(/^type /, '')).filter(Boolean);
const EXPORT = /^export (?:async )?(?:const|let|function\*?|class) (\w+)/gm;
function exportsOf(text) {
  const names = new Set([...text.matchAll(EXPORT)].map((found) => found[1]));
  for (const [, list] of text.matchAll(/^export (?:const|let) [[{]([^=]+)[\]}] =/gm))
    for (const name of namesIn(list)) names.add(name.split(':').pop().trim());
  for (const [, list] of text.matchAll(/^export \{([^}]+)\}/gm))
    for (const name of namesIn(list)) names.add(name.split(/\s+as\s+/).pop());
  if (/^export default/m.test(text)) names.add('default');
  if (/^export \* from/m.test(text)) names.add('*');
  return names;
}

test('every name imported is exported by the file it comes from', () => {
  const missing = [];
  let checked = 0;
  for (const [file, text] of sources) {
    for (const [, main, list, name] of text.matchAll(/^import\s+(?:(\w+)\s*,?\s*)?(?:\{([^}]*)\})?\s*from '([^']+)'/gm)) {
      const wanted = [...namesIn(list || '').map((one) => one.split(/\s+as\s+/)[0]), ...(main ? ['default'] : [])];
      for (const target of filesFor(file, name)) {
        const given = exportsOf(sources.get(target));
        checked += wanted.length;
        for (const one of wanted) if (!given.has(one) && !given.has('*')) missing.push(`${short(file)}: ${one} from ${short(target)}`);
      }
    }
  }
  assert.ok(checked > 1000);
  assert.deepEqual(missing, []);
});

test('no feature is left behind: something imports each one', () => {
  const asked = new Set();
  for (const text of [...sources.values(), ...['app.json', 'app.config.js', 'package.json'].filter(hasFile).map(readSource)])
    for (const [, name] of text.matchAll(/['"]([^'"\n]+)['"]/g)) asked.add(name.split('/').pop().replace(/\..*$/, ''));
  const left = [...sources.keys()].map(short).filter((file) => file.startsWith('features/') && !asked.has(path.basename(file).replace(/\..*$/, '')));
  assert.deepEqual(left, []);
});
