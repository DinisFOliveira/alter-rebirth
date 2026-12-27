/**
 * Protects against a crash only the built app has: to know what changed, the React compiler reads a property ("quit.id") before the
 * code that checks whether there is a quit at all.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { compile, inRoot, packagePath, requirePackage } = require('./harness.cjs');
const babel = requirePackage('@babel/core');
const { types } = babel;

// Looked at by hand: these are never missing where they are read.
const FINE = new Set([
  'PersonLine: edit',
  'PersonLine: person',
  'ToastHost: now',
  'AlterNote: quit',
  'QuitNote: quit',
  'SpeechBubble: said',
  'ExercisePicker: creating',
  'HoldMenu: menu',
  'SleepCard: saved',
  'Bedtime: offer',
  'AlertHost: alert',
  'MoneySpending: state.money',
  'QuitPlan: quit.plan',
  'SocialCard: s.done',
]);
const HOW = {
  presets: [[packagePath('babel-preset-expo'), { 'react-compiler': {} }]],
  caller: { name: 'metro', bundler: 'metro', platform: 'ios', isDev: false, engine: 'hermes', supportsReactCompiler: true },
};
const parse = (code, file) => babel.parseSync(code, { filename: file, babelrc: false, configFile: false, ...HOW });
const filesIn = (folder) =>
  fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(folder, entry.name);
    return entry.isDirectory() ? filesIn(file) : /\.(js|tsx)$/.test(entry.name) ? [file] : [];
  });

/** Looks at every function that isn't inside another, by name. */
const eachComponent = (tree, look) =>
  babel.traverse(tree, {
    Function(found) {
      if (!found.getFunctionParent()) look(found.node.id?.name || found.parent.id?.name, found);
    },
  });
/** "s.other" for s.other and s.other?.key's s?.other, null for anything that isn't a name or something in one. */
function pathOf(node) {
  if (types.isIdentifier(node)) return node.name;
  const inside = (types.isMemberExpression(node) || types.isOptionalMemberExpression(node)) && !node.computed ? pathOf(node.object) : null;
  return inside && `${inside}.${node.property.name}`;
}
/** What the code itself treats as maybe missing: a?.b, a && b, a ? b : c, if (!a), a == null, { x } = a || {}. */
function maybeMissing(component) {
  const names = new Set();
  const add = (node) => {
    if (types.isUnaryExpression(node, { operator: '!' })) add(node.argument);
    if (pathOf(node)) names.add(pathOf(node));
  };
  component.traverse({
    OptionalMemberExpression: ({ node }) => node.optional && add(node.object),
    LogicalExpression: ({ node }) => add(node.left),
    ConditionalExpression: ({ node }) => add(node.test),
    IfStatement: ({ node }) => add(node.test),
    UnaryExpression: ({ node }) => add(node),
    BinaryExpression: ({ node }) => types.isNullLiteral(node.right) && add(node.left),
    VariableDeclarator({ node }) {
      if (types.isObjectPattern(node.id) && types.isLogicalExpression(node.init)) for (const one of node.id.properties) add(one.value);
    },
  });
  return names;
}

test('nothing that can be missing is read before it is checked', () => {
  const found = [];
  let seen = 0;
  for (const file of filesIn(inRoot('src'))) {
    const source = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    if (!/from 'react'/.test(source)) continue;
    seen += 1;
    const missing = new Map();
    eachComponent(parse(source, file), (name, component) => missing.set(name, maybeMissing(component)));
    eachComponent(parse(compile(source, file, HOW), file), (name, component) => {
      component.traverse({
        // The compiler writes: if ($[3] !== quit.id)
        BinaryExpression({ node: { operator, left, right } }) {
          const kept = types.isMemberExpression(left, { computed: true }) && left.object.name === '$';
          if (operator !== '!==' || !kept || !types.isMemberExpression(right)) return;
          for (let thing = right.object; thing; thing = thing.object) {
            const reads = `${name}: ${pathOf(thing)}`;
            if (missing.get(name)?.has(pathOf(thing)) && !FINE.has(reads)) found.push(`${path.basename(file)} ${reads}, for ${pathOf(right)}`);
          }
        },
      });
    });
  }
  assert.ok(seen > 50);
  assert.deepEqual([...new Set(found)], []);
});

test('no screen reads the clock by itself: the compiler would keep that moment for as long as the app is open', () => {
  const found = [];
  const reads = ({ callee, arguments: given }) =>
    !given.length && (types.isIdentifier(callee, { name: 'dayKey' }) || types.isIdentifier(callee, { name: 'nowHHMM' }) || pathOf(callee) === 'Date.now');
  for (const file of filesIn(inRoot('src'))) {
    const source = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
    if (!/from 'react'/.test(source)) continue;
    eachComponent(parse(source, file), (name, component) => {
      if (!/^([A-Z]|use[A-Z])/.test(name || '')) return;
      const look = (path, read) => {
        if (read && path.getFunctionParent()?.node === component.node) found.push(`${path.node.loc.start.line} ${name}`);
      };
      component.traverse({
        CallExpression: (path) => look(path, reads(path.node)),
        NewExpression: (path) => look(path, types.isIdentifier(path.node.callee, { name: 'Date' }) && !path.node.arguments.length),
      });
    });
  }
  assert.deepEqual(found, []);
});
