/**
 * Draws the widgets of src/widgets the way the phone does: the layout travels as text and runs in the small runtime of
 * expo-widgets, with its own React and its own @expo/ui. What comes out is the tree iOS draws, or Android with 'android' at the end.
 */
const fs = require('fs');
const path = require('path');
const { any, compile, inRoot, packagePath, requirePackage } = require('./harness.cjs');

const BUNDLE = inRoot('node_modules/expo-widgets/bundle');
const STUBS = {
  react: 'react-stub.ts',
  'react-native': 'react-native-stub.ts',
  expo: 'expo-stub.ts',
  'expo-modules-core': 'expo-modules-core-stub.ts',
  'react/jsx-runtime': 'jsx-runtime-stub.ts',
  'react/jsx-dev-runtime': 'jsx-runtime-stub.ts',
};
const ENDINGS = ['', '.ios.js', '.native.js', '.js', '.ts', '.tsx', '/index.ios.js', '/index.js', '/index.ts'];
const isFile = (file) => fs.existsSync(file) && fs.statSync(file).isFile();

const find = (from, name) => {
  if (STUBS[name]) return path.join(BUNDLE, STUBS[name]);
  let base = inRoot(`node_modules/${name}`);
  if (name.startsWith('.')) base = path.join(path.dirname(from), name);
  else if (name.startsWith('@expo/ui')) base = inRoot(`node_modules/@expo/ui/build/${name.slice('@expo/ui/'.length)}`);
  const end = ENDINGS.find((ending) => isFile(base + ending));
  if (end === undefined) throw new Error(`${name}, asked for by ${from}, isn't there`);
  return base + end;
};
const loaded = new Map();
const load = (file) => {
  if (/node_modules[\\/]react-native[\\/]/.test(file)) return any; // the real bundle has stand-ins for these too
  if (loaded.has(file)) return loaded.get(file).exports;
  const module = { exports: {} };
  loaded.set(file, module);
  const code = compile(fs.readFileSync(file, 'utf8'), file, {
    presets: [[packagePath('@babel/preset-typescript'), { allExtensions: true, isTSX: true }]],
    plugins: [[packagePath('@babel/plugin-transform-react-jsx'), { runtime: 'automatic' }], packagePath('@babel/plugin-transform-modules-commonjs')],
  });
  new Function('require', 'module', 'exports', code)((name) => load(find(file, name)), module, module.exports);
  return module.exports;
};

const globals = {};
const start = (platform) => {
  if (globals[platform]) return globals[platform];
  globalThis.__DEV__ = true; // so a frame() that mixes fixed and flexible sizes complains
  load(path.join(BUNDLE, 'index.ts'));
  const ui = load(path.join(BUNDLE, platform === 'android' ? 'ui-globals.android.ts' : 'ui-globals.ts'));
  globals[platform] = { ...ui, ...load(path.join(BUNDLE, 'jsx-runtime-stub.ts')) };
  return globals[platform];
};

/** A widget or Live Activity as the app hands it over: { name, layout (text), props (the first ones) }. `engine`: built for Hermes or not. */
function widgetOf(name, engine = 'hermes', platform = 'ios') {
  const file = inRoot(`src/widgets/${name}${platform === 'android' ? '.android' : ''}.tsx`);
  const code = compile(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), file, {
    presets: [[packagePath('babel-preset-expo'), { 'react-compiler': {} }]],
    caller: { name: 'metro', bundler: 'metro', platform, isDev: false, engine, supportsReactCompiler: true },
  });
  let made = null;
  const create = (kind, layout, props) => (made = { name: kind, layout, props });
  const env = { env: { NODE_ENV: 'production', EXPO_OS: platform } };
  const from = (name) => (name === 'expo-widgets' ? { createWidget: create, createLiveActivity: create } : any);
  new Function('require', 'module', 'exports', 'process', code)(from, { exports: {} }, {}, env);
  return made;
}

const layouts = new Map();
const wear = (layout, platform = 'ios') => {
  const names = start(platform);
  if (!layouts.has(layout)) layouts.set(layout, new Function(...Object.keys(names), `return (${layout})`)(...Object.values(names)));
  globalThis.__expoWidgetLayout = layouts.get(layout);
  return layouts.get(layout);
};
const environment = (env) => ({ widgetRenderingMode: 'fullColor', colorScheme: 'dark', timestamp: Date.now(), ...env });
const plain = (value) => JSON.parse(JSON.stringify(value));

/** What iOS draws for these props. env: { widgetFamily: 'systemLarge', configuration: {…} }. */
const draw = (layout, props, env, platform) => {
  wear(layout, platform);
  return plain(globalThis.__expoWidgetRender(props, environment(env)));
};
/** What a touch on the button `target` changes in the props, or nothing when there is no such button. */
const press = (layout, props, env, platform) => {
  wear(layout, platform);
  return globalThis.__expoWidgetHandlePress(props, environment(env));
};
/** A Live Activity: one tree for each of its places. */
const drawActivity = (layout, props, env) => plain(wear(layout)(props, environment(env)));

/** Goes over every view of a tree. */
function eachView(tree, look) {
  if (Array.isArray(tree)) return tree.forEach((view) => eachView(view, look));
  if (!tree || typeof tree !== 'object') return undefined;
  if (tree.type) look(tree);
  return eachView(tree.props?.children, look);
}
/** The words on it, in order. */
const wordsOf = (tree) => {
  const words = [];
  eachView(tree, ({ type, props }) => {
    if (type === 'TextView') words.push([props.children ?? props.text ?? ''].flat().join(''));
  });
  return words;
};

module.exports = { draw, drawActivity, eachView, press, requirePackage, widgetOf, wordsOf };
