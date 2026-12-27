/**
 * Runs the tests, each file in a process of its own, and prints only what fails and one line at the end.
 *   npm test                         all of them
 *   node tests/run.cjs food          only the files with "food" in the name (several words: any of them)
 *   node tests/money-budget.test.cjs one file, with every test it has
 * TEST_JOBS=2 runs two at a time; without it, one for each processor and never more than six.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { run } = require('node:test');

const words = process.argv.slice(2);
const files = fs
  .readdirSync(__dirname)
  .filter((name) => name.endsWith('.test.cjs') && (!words.length || words.some((word) => name.includes(word))))
  .map((name) => path.join(__dirname, name));
if (!files.length) {
  console.error(`No test file has ${words.join(' or ')} in its name.`);
  process.exit(1);
}

const started = performance.now();
const count = { passed: 0, failed: 0, skipped: 0 };
const output = new Map(); // what each file printed, shown only if it fails before its tests start
const nameOf = (file) => path.basename(file || '');

const concurrency = Number(process.env.TEST_JOBS) || Math.min(6, os.availableParallelism());
const tests = run({ files, concurrency });
const keep = ({ file, message }) => output.set(file, (output.get(file) || '') + message);
tests.on('test:stderr', keep);
tests.on('test:pass', ({ details, skip }) => {
  if (details.type === 'suite') return;
  if (skip !== undefined) count.skipped += 1;
  else count.passed += 1;
});
tests.on('test:fail', ({ name, file, line, details }) => {
  const { failureType, cause } = details.error;
  if (failureType === 'subtestsFailed') return; // the file of a test already told
  count.failed += 1;
  const ownFile = path.basename(name) === nameOf(file); // the file itself broke, outside its tests
  console.log(`\n✖ ${nameOf(file)}${ownFile ? '' : `:${line}  ${name}`}`);
  const why = String((ownFile && output.get(file)) || cause?.stack || cause || details.error.message);
  console.log(why.replace(/\n +at .*node:internal.*/g, '').replace(/^/gm, '  '));
});
tests.on('end', () => {
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  const parts = [`${count.passed} passed`, count.failed && `${count.failed} failed`, count.skipped && `${count.skipped} skipped`];
  console.log(`${count.failed ? '\n' : ''}${parts.filter(Boolean).join(', ')} in ${files.length} files, ${seconds} s`);
  process.exitCode = count.failed ? 1 : 0;
});
tests.resume();
