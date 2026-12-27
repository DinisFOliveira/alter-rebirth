/** Protects the drawings of the alter: every level, mood, size and style draws, locked ones are only a shape, and every picture is used. */
process.env.NODE_ENV = 'production'; // before React is loaded
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const test = require('node:test');
const { createApp, inRoot, readSource, requirePackage } = require('./harness.cjs');

const React = requirePackage('react');
const web = requirePackage('react-native-web');
const { renderToStaticMarkup } = requirePackage('react-dom/server');

/** react-native-svg as a browser gets it: files ending in .web.js come first, and react-native is react-native-web. */
function loadSvg() {
  const { _load, _resolveFilename } = Module;
  Module._load = function (name, ...rest) {
    if (name === 'react-native') return web;
    if (name.startsWith('@react-native/assets-registry')) return { getAssetByID: () => null };
    return _load.call(this, name, ...rest);
  };
  Module._resolveFilename = function (name, parent, ...rest) {
    if (name.startsWith('.') && /react-native-svg/.test(parent?.filename || ''))
      for (const end of ['.web.js', '/index.web.js']) {
        const file = path.resolve(path.dirname(parent.filename), name) + end;
        if (fs.existsSync(file)) return file;
      }
    return _resolveFilename.call(this, name, parent, ...rest);
  };
  try {
    return require(inRoot('node_modules/react-native-svg/lib/commonjs/ReactNativeSVG.web.js'));
  } finally {
    Object.assign(Module, { _load, _resolveFilename });
  }
}

const svg = loadSvg();
const Svg = svg.default || svg.Svg;
const { feature } = createApp({ mode: 'expo', react: React, mocks: { 'react-native': web, 'react-native-svg': svg } });
const { default: Avatar, AlterFigure } = feature('AlterAvatar');
const { alterArt } = feature('alterArt');
const { STAGES, stages } = feature('alter');
const { default: Scenery, sceneFor } = feature('Scenery');
const { ALTER_STYLES, setAlterStyle, alterStyle, isThemed } = feature('alterStyle');
const { pictureOf } = feature('alterPictures');

const MOODS = ['tired', 'calm', 'proud', 'fire', 'strong', 'rest', 'low', undefined];
const SIZES = [48, 164, 240, 400];
const h = React.createElement;
const draw = renderToStaticMarkup;
const figure = (props) => draw(h(Svg, { viewBox: '0 0 200 200' }, h(AlterFigure, props)));
const avatar = (props) => draw(h(Avatar, props));
const all = (markup, pattern) => [...markup.matchAll(pattern)].map((match) => match[1]);
const idsIn = (markup) => all(markup, / id="([^"]+)"/g);
const shapesIn = (markup) => (markup.match(/<(path|circle|rect|ellipse)\b/g) || []).length;

/** Nothing missing in the drawing, no id twice, and every gradient it points at is there. */
const isClean = (markup, what) => {
  assert.ok(!/NaN|undefined|null|Infinity/.test(markup), what);
  const ids = idsIn(markup);
  assert.equal(new Set(ids).size, ids.length, `${what}: an id twice`);
  for (const id of all(markup, /url\(#([^)"]+)\)/g)) assert.ok(ids.includes(id), `${what}: no ${id}`);
};

test('every level in every mood and size', () => {
  STAGES.forEach((level, stage) => {
    for (const mood of MOODS) {
      for (const small of [false, true]) {
        const markup = figure({ stage, mood, small, tag: 't' });
        isClean(markup, `figure ${stage + 1} ${mood} ${small}`);
        assert.ok(markup.toUpperCase().includes(level.color), 'its colour');
      }
      for (const size of SIZES)
        for (const animated of [true, false])
          isClean(avatar({ stage, mood, size, animated, tag: 't', label: size === 240 ? 'x' : '' }), `avatar ${stage + 1} ${mood} ${size}`);
    }
  });
});

test('levels and moods can be told apart, without too many shapes', () => {
  const seen = new Set();
  STAGES.forEach((_, stage) => {
    // asleep it has one look; awake, one for each mood
    const looks = new Set(['tired', 'calm', 'proud', 'fire'].map((mood) => figure({ stage, mood })));
    assert.equal(looks.size, { 0: 1, 1: 2, 9: 3 }[stage] ?? 4, `moods at level ${stage + 1}`);
    const plain = figure({ stage });
    assert.ok(!seen.has(plain), `level ${stage + 1} looks like another`);
    seen.add(plain);
    assert.ok(shapesIn(plain) <= 120, `${shapesIn(plain)} shapes at level ${stage + 1}`);
    assert.ok(shapesIn(figure({ stage, small: true })) <= shapesIn(plain));
    const live = shapesIn(avatar({ stage, size: 240, label: 'x' }));
    assert.ok(live <= 120, `${live} shapes in the live one at level ${stage + 1}`);
  });
});

test('a locked one is a black shape of its own, whatever the mood', () => {
  const outlines = new Set();
  STAGES.forEach((_, stage) => {
    for (const props of [{ tag: 'l', mood: 'fire' }, { small: true }]) {
      const markup = draw(h(Svg, null, h(AlterFigure, { stage, locked: true, ...props })));
      const colors = new Set(all(markup, / (?:fill|stroke)="([^"]+)"/g).filter((color) => color !== 'none'));
      assert.deepEqual([...colors], ['#000000'], `locked ${stage + 1}`);
      assert.equal(idsIn(markup).length, 0);
      assert.ok(!/(fill|stroke)-opacity="0?\./.test(markup));
    }
    for (const size of [48, 260]) isClean(avatar({ stage, size, locked: true, animated: false }), 'locked avatar');
    outlines.add(figure({ stage, locked: true }));
  });
  assert.equal(outlines.size, STAGES.length);
});

test('nothing falls off the sheet, and the drawing is made once', () => {
  STAGES.forEach((_, stage) => {
    const art = alterArt(stage);
    assert.equal(alterArt(stage), art);
    for (const { d } of [...art.orbit, ...art.wings, ...art.body])
      for (const [point, x, y] of d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g))
        assert.ok(+x >= -4 && +x <= 204 && +y >= 0 && +y <= 200, `level ${stage + 1}: ${point}`);
  });
});

test('several on one screen, and levels out of range', () => {
  const path = STAGES.map((_, i) => h(Avatar, { key: i, stage: i, size: 48, tag: 'path', animated: false, locked: i > 6 }));
  const page = h(
    web.View,
    null,
    h(Avatar, { stage: 9, size: 164, tag: 'ring' }),
    h(Avatar, { stage: 9, size: 342, tag: 'cover' }),
    h(Avatar, { stage: 9, size: 240, label: 'x' }),
    ...path,
    h(Svg, null, h(AlterFigure, { stage: 9, tag: 'card' })),
  );
  isClean(draw(page), 'one page');
  for (const stage of [-3, 99]) isClean(figure({ stage }), 'out of range');
});

test('the sky for each streak', () => {
  const skies = { 0: 'night', 1: 'first light', 3: 'dawn', 7: 'sunrise', 14: 'a clear morning', 30: 'a golden day', 400: 'a golden day' };
  for (const [streak, name] of Object.entries(skies)) {
    assert.equal(sceneFor(+streak).name, name);
    for (const [width, height] of [
      [390, 844],
      [350, 370],
    ])
      isClean(draw(h(Scenery, { streak: +streak, width, height, tag: 's' })), `sky ${name}`);
  }
  assert.equal(sceneFor(3).next, 4);
  assert.equal(sceneFor(3).nextName, 'sunrise');
  assert.equal(sceneFor(30).next, null);
  assert.equal(draw(h(Scenery, { streak: 3, width: 0, height: 0 })), '');
});

test('four styles, whatever was saved', () => {
  assert.deepEqual(
    ALTER_STYLES.map((style) => style.key),
    ['default', 'minimal', 'themed', 'mythic'],
  );
  assert.equal(new Set(ALTER_STYLES.map((style) => style.name)).size, 4);
  for (const nonsense of [undefined, null, '', 'nope', '__proto__', 7]) assert.equal(setAlterStyle(nonsense), 'default');
});

for (const { key } of ALTER_STYLES)
  test(`the ${key} style draws every level in every mood`, () => {
    assert.equal(setAlterStyle(key), key);
    assert.equal(alterStyle(), key);
    assert.equal(stages(), stages(key));
    const list = stages(key);
    assert.equal(list.length, 10);
    assert.equal(new Set(list.map((level) => level.name)).size, 10);
    list.forEach((level, i) => {
      for (const part of ['name', 'color', 'desc', 'motivation']) assert.ok(level[part], `${key} ${i} ${part}`);
      assert.match(level.color, /^#[0-9A-F]{6}$/i);
      assert.equal(level.minLevel, STAGES[i].minLevel);
    });
    for (let stage = 0; stage < 10; stage++) {
      for (const mood of MOODS) {
        for (const small of [false, true]) isClean(figure({ stage, mood, small, tag: 't' }), `${key} figure ${stage} ${mood}`);
        for (const size of SIZES)
          for (const round of [false, true])
            isClean(
              avatar({ stage, mood, size, round, animated: size !== 48, tag: 't', label: size === 240 ? 'x' : '' }),
              `${key} avatar ${stage} ${mood}`,
            );
      }
      for (const size of [48, 260]) isClean(avatar({ stage, size, locked: true, animated: false }), `${key} locked`);
      if (!isThemed(key)) continue;
      const picture = pictureOf(key, stage);
      assert.ok(picture?.base && picture.dark && picture.near, `${key} picture ${stage}`);
      assert.notEqual(picture.base, picture.dark);
    }
    for (const stage of [-3, 99]) isClean(figure({ stage }), `out of range ${key}`);
    // a style asked for by name wins over the one the app wears (the chooser)
    setAlterStyle('default');
    const own = avatar({ stage: 7, size: 240 });
    assert.equal(avatar({ stage: 7, size: 240, look: 'default' }), own);
    if (key !== 'default') assert.notEqual(avatar({ stage: 7, size: 240, look: key }), own, key);
  });

test('every picture is used once, and together they stay small', () => {
  const used = all(readSource('src/features/alterPictures.js'), /require\('([^']+)'\)/g).map((name) => path.basename(path.dirname(name)) + '/' + path.basename(name));
  const files = ['themed', 'mythic'].flatMap((style) => fs.readdirSync(inRoot(`assets/alters/${style}`)).map((name) => `${style}/${name}`));
  assert.deepEqual([...used].sort(), files.sort());
  const megabytes = files.reduce((sum, name) => sum + fs.statSync(inRoot(`assets/alters/${name}`)).size, 0) / 1048576;
  assert.ok(megabytes < 8, `${megabytes} MB`);
});
