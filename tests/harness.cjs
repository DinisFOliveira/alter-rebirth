/**
 * Loads the app's own code in node, without a phone: Babel turns each file into something node can run, and whatever is
 * native is replaced by a stand-in that accepts any call. Nothing here touches the network or the disk outside the
 * temporary folder.
 *
 *   const { feature, store, setNow } = require('./harness.cjs').createApp();
 *   const money = feature('money');            // src/features/money.js
 *   setNow('2026-12-24', '08:30');             // the clock the app sees
 */
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(process.env.APP_ROOT || path.join(__dirname, '..'));
const inRoot = (file) => path.join(ROOT, file);
const readSource = (file) => fs.readFileSync(inRoot(file), 'utf8').replace(/\r\n/g, '\n');
const hasFile = (file) => fs.existsSync(inRoot(file));
/** The fastest of a few runs, in milliseconds: how long something takes when the machine isn't busy with something else. */
const bestTime = (run, times = 5) => {
  const took = Array.from({ length: times }, () => {
    const started = performance.now();
    run();
    return performance.now() - started;
  });
  return Math.min(...took);
};
/** No test uses the network. One that needs an answer puts its own fetch here. */
globalThis.fetch = async (url) => {
  throw new Error(`a test asked the network for ${url}`);
};

/** For a test about files that only some branches have: test('…', needs('src/widgets/MoneyWidget.tsx'), () => …) skips without them. */
const needs = (...files) => {
  const missing = files.find((file) => !hasFile(file));
  return missing ? { skip: `${missing} is not on this branch` } : {};
};
/** A package of the app, whichever folder the tests run from. */
const packagePath = (name) => require.resolve(name, { paths: [ROOT] });
const requirePackage = (name) => require(packagePath(name));

// ---------- The clock ----------
// It stands still at a day of our own, so no test depends on the day it runs. Times are local: the same in any time zone.
const RealDate = Date;
let now = new RealDate(2026, 11, 25, 10).getTime();
globalThis.Date = class extends RealDate {
  constructor(...parts) {
    if (parts.length) super(...parts);
    else super(now);
  }

  static now() {
    return now;
  }
};
/** Sets the clock: a day and a time of day, or milliseconds. */
const setNow = (day, time = '10:00') => {
  if (typeof day === 'number') now = day;
  else {
    const [year, month, date] = day.split('-').map(Number);
    const [hours, minutes] = time.split(':').map(Number);
    now = new RealDate(year, month - 1, date, hours, minutes).getTime();
  }
  return new Date();
};

// ---------- Stand-ins ----------
/** Accepts anything: any property of it, call to it or `new` of it is itself again. It is never a promise. */
const any = new Proxy(function () {}, {
  get: (target, key) => {
    if (key === '__esModule') return true;
    if (key === 'then') return undefined;
    if (key === Symbol.toPrimitive) return () => '';
    if (key === Symbol.iterator) return () => [][Symbol.iterator]();
    return any;
  },
  apply: () => any,
  construct: () => any,
});
const STORAGE = '@react-native-async-storage/async-storage';
/** The phone's storage, empty and forgotten at the end. */
const fakeStorage = () => {
  const kept = new Map();
  return {
    default: {
      getItem: async (key) => kept.get(key) ?? null,
      setItem: async (key, value) => void kept.set(key, value),
      removeItem: async (key) => void kept.delete(key),
    },
  };
};
/**
 * Notifications of an iPhone that only writes down what it is asked to show:
 *   createApp({ mocks: { 'expo-notifications': phone.module } })
 *   phone.waiting()     what is scheduled, in order: { at, title, body, categoryIdentifier }
 *   phone.arrives({…})  what the app says to do with one that arrives while it is open
 */
const fakeNotifications = () => {
  const scheduled = new Map();
  let count = 0;
  let handler = null;
  const nothing = async () => {};
  return {
    waiting: () =>
      [...scheduled.values()].map(({ content, trigger }) => ({ at: trigger.date.getTime(), ...content })).sort((a, b) => a.at - b.at),
    get: (identifier) => scheduled.get(identifier),
    arrives: (data) => handler({ request: { content: { data } } }),
    module: {
      SchedulableTriggerInputTypes: { DATE: 'date' },
      setNotificationHandler: (given) => {
        handler = given.handleNotification;
      },
      setNotificationCategoryAsync: nothing,
      addNotificationResponseReceivedListener() {},
      getLastNotificationResponse: () => null,
      clearLastNotificationResponse() {},
      getPermissionsAsync: async () => ({ granted: true }),
      cancelAllScheduledNotificationsAsync: async () => scheduled.clear(),
      cancelScheduledNotificationAsync: async (identifier) => {
        scheduled.delete(identifier);
      },
      scheduleNotificationAsync: async (request) => {
        scheduled.set(request.identifier || `number ${(count += 1)}`, request);
      },
    },
  };
};
const reactNative = new Proxy(
  {
    __esModule: true,
    default: any,
    AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
    Platform: { OS: 'ios', select: (options) => options.ios ?? options.default },
    StyleSheet: { create: (styles) => styles, flatten: (style) => style, hairlineWidth: 0.5 },
    Dimensions: { get: () => ({ width: 390, height: 844 }) },
    Easing: new Proxy({}, { get: () => () => (t) => t }),
  },
  { get: (target, key) => (key in target ? target[key] : any) },
);

// ---------- Babel ----------
// What Babel makes of a file is kept in the temporary folder, by its content: the next run doesn't need Babel at all.
const CACHE = path.join(os.tmpdir(), 'alter-rebirth-tests');
/** Babel on one source, with `how`: { presets, plugins, caller }. */
function compile(source, file, how) {
  const recipe = JSON.stringify(how).replaceAll(JSON.stringify(ROOT).slice(1, -1), '');
  const version = requirePackage('@babel/core/package.json').version;
  const key = crypto.createHash('sha1').update([version, recipe, path.relative(ROOT, file), source].join('\0')).digest('hex');
  const cached = path.join(CACHE, `${key}.js`);
  try {
    return fs.readFileSync(cached, 'utf8');
  } catch {
    // not made yet
  }
  const options = { filename: file, babelrc: false, configFile: false, compact: false, ...how };
  const { code } = requirePackage('@babel/core').transformSync(source, options);
  const partial = `${cached}.${process.pid}`;
  try {
    fs.mkdirSync(CACHE, { recursive: true });
    fs.writeFileSync(partial, code);
    fs.renameSync(partial, cached);
  } catch {
    fs.rmSync(partial, { force: true }); // another test got there first
  }
  return code;
}

/** 'plain': JSX becomes calls to __h. 'expo': what the app is really built with, React compiler apart. */
const howTo = (mode, file) =>
  mode === 'expo'
    ? { presets: [packagePath('babel-preset-expo')], caller: { name: 'metro', platform: 'ios' } }
    : {
        plugins: [
          ...(/\.tsx?$/.test(file) ? [[packagePath('@babel/plugin-transform-typescript'), { isTSX: file.endsWith('x') }]] : []),
          [packagePath('@babel/plugin-transform-react-jsx'), { runtime: 'classic', pragma: '__h', pragmaFrag: '__f' }],
          packagePath('@babel/plugin-transform-modules-commonjs'),
        ],
      };

/** What the store keeps to itself and the tests also need. */
const STORE_INTERNALS = ['migrate', 'makeDefaultState', 'withDiary', 'goesBy', 'caughtUp'];
const ASSET = /\.(png|webp|jpg|wav|mp3|m4a|caf|ttf)$/;
const isFile = (file) => fs.existsSync(file) && fs.statSync(file).isFile();
const resolveFile = (file) => ['', '.js', '.tsx', '.ts'].map((end) => file + end).find(isFile) ?? file;

/**
 * The app, with a memory of its own.
 *   mocks   modules to replace, by the name in the import: { 'expo-notifications': {…}, './saved': {…} };
 *           for react, only what is different
 *   mode    'plain' or 'expo', see howTo()
 *   react   what `react` is; without it, enough of it to open the store and call components as functions
 *   dev     the value of __DEV__
 *   env     more of process.env
 *   globals names every file of the app sees with another value: { setTimeout: … }
 */
function createApp({ mocks: given = {}, mode = 'plain', react = null, dev = false, env = {}, globals = {} } = {}) {
  const mocks = { [STORAGE]: fakeStorage(), ...given };
  let state = null; // what the store holds
  let provided = null; // what it gives to the screens
  const fakeReact = {
    __esModule: true,
    default: any,
    createContext: () => ({ Provider: 'Provider' }),
    useState: (initial) => {
      const first = typeof initial === 'function' ? initial() : initial;
      const set = (next) => {
        state = typeof next === 'function' ? next(state ?? first) : next;
      };
      return [state ?? first, set];
    },
    useContext: () => provided,
    useEffect() {},
    useLayoutEffect() {},
    useInsertionEffect() {},
    useRef: (value) => ({ current: value }),
    useMemo: (make) => make(),
    useCallback: (fn) => fn,
    useSyncExternalStore: (subscribe, get) => get(),
    useReducer: (reducer, initial) => [initial, () => {}],
    useId: () => 'id',
    useTransition: () => [false, (fn) => fn()],
    useDeferredValue: (value) => value,
    startTransition: (fn) => fn(),
    memo: (component) => component,
    forwardRef: (component) => component,
  };
  const element = (type, props, ...children) => {
    if (type === 'Provider') provided = props.value;
    return { type, props: { ...props, children: children.flat(Infinity) } };
  };
  const names = Object.keys(globals);
  const loaded = new Map();

  const load = (wanted) => {
    const file = resolveFile(wanted);
    if (ASSET.test(file)) return file;
    if (loaded.has(file)) return loaded.get(file).exports;
    const module = { exports: {} };
    loaded.set(file, module);
    const source = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    if (file.endsWith('.json')) {
      module.exports = JSON.parse(source);
      return module.exports;
    }
    let code = compile(source, file, howTo(mode, file));
    if (path.basename(file) === 'store.js') code += STORE_INTERNALS.map((name) => `\nexports.${name} = ${name};`).join('');
    const requireFrom = (name) => {
      if (name === 'react') return react ?? { ...fakeReact, ...mocks.react };
      if (name in mocks) return { __esModule: true, ...mocks[name] };
      if (name.startsWith('.')) return load(path.join(path.dirname(file), name));
      if (name.startsWith('@/')) return load(inRoot(`src/${name.slice(2)}`));
      if (name === 'react-native') return reactNative;
      if (/^(@babel\/runtime|react\/)/.test(name)) return requirePackage(name);
      return any;
    };
    const scope = ['require', 'module', 'exports', 'process', '__DEV__', '__h', '__f', ...names];
    const process = { env: { NODE_ENV: 'production', EXPO_OS: 'ios', ...env } };
    const values = [requireFrom, module, module.exports, process, dev, element, 'Fragment', ...names.map((name) => globals[name])];
    new Function(...scope, `${code}\n//# sourceURL=${file.replace(/\\/g, '/')}`)(...values);
    return module.exports;
  };

  const feature = (name) => load(inRoot(`src/features/${name}`));
  const open = (next) => {
    if (next !== undefined) state = next;
    feature('store').StoreProvider({ children: null });
    return provided;
  };
  return {
    /** A file of src/features, by its name. */
    feature,
    /** Any other file, by its path in the project. */
    file: (name) => load(inRoot(name)),
    get store() {
      return feature('store');
    },
    get dates() {
      return feature('dates');
    },
    /** Opens the store on a state and gives what the screens get: { state, ...actions }. Call it again after each action. */
    open,
    /** The state the store holds now. */
    state: () => state,
    /** The same, in one object: `do` has the store's actions and `state` what it holds after them. */
    /** The state after one action of the store. */
    act: (initial, name, ...args) => {
      open(initial)[name](...args);
      return state;
    },
    storeWith: (initial) => ({
      do: open(initial),
      get state() {
        return state;
      },
    }),
  };
}

module.exports = { ROOT, RealDate, any, bestTime, compile, createApp, fakeNotifications, hasFile, inRoot, needs, packagePath, readSource, requirePackage, setNow };
