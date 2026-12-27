/**
 * Protects pages from the React Compiler. What a tap reads (`onPress={() => swap(s.other.key)}`) it reads on every render, to know
 * whether to make the function again: with `s.other` null the page breaks, though the button that taps isn't even there. The
 * types know what can be null, so they look at the code as the compiler leaves it. Read it while drawing instead: `s.other?.key`.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const babel = require('@babel/core');
const ts = require('typescript');

const root = path.join(__dirname, '..');
const plugins = [[require.resolve('babel-plugin-react-compiler'), { target: '19' }]];
/** The compiler's own memory says nothing about types, so it must not hide them. */
const MEMORY = /import \{ c as (\w+) \} from ["']react\/compiler-runtime["'];/;
/** Where it asks whether something inside something changed: `if ($[3] !== s.other.key)`. */
const ASKS = /\$\w*\[\d+\] !== \w+\./;
const NULLS = [2531, 2532, 2533, 18047, 18048, 18049];

const compiled = (code, filename) =>
  babel
    .transformSync(code, { filename, babelrc: false, configFile: false, parserOpts: { plugins: ['jsx', ...(/\.tsx?$/.test(filename) ? ['typescript'] : [])] }, plugins })
    .code.replace(MEMORY, (_, c) => `/** @type {(n: number) => never[]} */ const ${c} = () => [];`);

const sources = fs
  .readdirSync(path.join(root, 'src'), { recursive: true })
  .map((name) => path.join(root, 'src', String(name)))
  .filter((file) => /\.[jt]sx?$/.test(file) && !file.endsWith('.d.ts'));

test('nothing that can be null is read on every render because a tap reads it', () => {
  const plain = (file) => path.resolve(file).replace(/\\/g, '/').toLowerCase();
  const code = new Map(sources.map((file) => [plain(file), compiled(fs.readFileSync(file, 'utf8'), file)]));
  // One with the mistake, or a check that finds nothing would look the same as one that doesn't work.
  const wrong = path.join(root, 'src/features/wrong-on-purpose.js');
  code.set(plain(wrong), compiled("import { useState } from 'react';\nexport function Card({ swap }) {\n  const [n] = useState(0);\n  const s = { other: n ? null : { key: 'a' } };\n  const { other } = s;\n  return <button onClick={() => swap(other.key)} />;\n}\n", wrong));

  const { options, fileNames } = ts.getParsedCommandLineOfConfigFile(
    path.join(root, 'tsconfig.json'),
    { allowJs: true, checkJs: true, noEmit: true, strict: false, strictNullChecks: true, skipLibCheck: true, incremental: false },
    { ...ts.sys, onUnRecoverableConfigFileDiagnostic: assert.fail }
  );
  const host = ts.createCompilerHost(options);
  const { readFile, fileExists, getSourceFile } = host;
  host.readFile = (file) => code.get(plain(file)) ?? readFile(file);
  host.fileExists = (file) => code.has(plain(file)) || fileExists(file);
  host.getSourceFile = (file, target, ...rest) => (code.has(plain(file)) ? ts.createSourceFile(file, code.get(plain(file)), target, true) : getSourceFile.call(host, file, target, ...rest));
  // Only the ones where the compiler asks whether something inside something changed.
  const files = [...sources, wrong].filter((file) => ASKS.test(code.get(plain(file))));
  const program = ts.createProgram([...files, ...fileNames.filter((file) => file.endsWith('.d.ts'))], options, host);

  const found = files.flatMap((file) => {
    const source = program.getSourceFile(file.replace(/\\/g, '/'));
    return program
      .getSemanticDiagnostics(source)
      .filter((d) => NULLS.includes(d.code))
      .map((d) => source.text.split('\n')[source.getLineAndCharacterOfPosition(d.start).line].trim())
      .filter((line) => ASKS.test(line))
      .map((line) => `${path.basename(file)}: ${line}`);
  });
  assert.match(found.pop() ?? '', /wrong-on-purpose.*other\.key/, 'the check itself no longer works');
  assert.deepEqual(found, []);
});
