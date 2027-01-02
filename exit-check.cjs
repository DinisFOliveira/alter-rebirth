// node exit-check.cjs <udid> <bundle> <out>: closes the app as before (old, and slow: 60 ms more before the end) and as it does now (new), and counts the crash reports of each, by the process they are about.
const { execFileSync } = require('child_process'); const fs = require('fs'); const [, , udid, id, out] = process.argv;
const sleep = (s) => execFileSync('sleep', [String(s)]); const dir = `${process.env.HOME}/Library/Logs/DiagnosticReports`; const kept = '/tmp/native-check/reports'; fs.mkdirSync(kept, { recursive: true });
const log = []; const say = (l) => { log.push(l); console.log(l); fs.writeFileSync(`${out}/exit.txt`, log.join('\n')); };
const collect = () => { for (const f of fs.readdirSync(dir)) if (/^AlterRebirth.*\.ips$/.test(f)) { try { fs.copyFileSync(`${dir}/${f}`, `${kept}/${Date.now()}-${f}`); fs.rmSync(`${dir}/${f}`); } catch {} } };
const run = (args, env = {}) => { try { return execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', timeout: 240000, env: { ...process.env, ...env } }); } catch (e) { return `ERR ${e.stderr || e.message}`; } };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
run(['launch', udid, id]); sleep(20); run(['terminate', udid, id]); sleep(2); run(['launch', udid, id], { SIMCTL_CHILD_MallocScribble: '1', SIMCTL_CHILD_NSZombieEnabled: 'YES' }); sleep(9); run(['io', udid, 'screenshot', `${out}/exit-first.png`]); run(['terminate', udid, id]); collect();
const ways = ['boom', 'old', 'slow', 'new']; const sum = Object.fromEntries(ways.map((w) => [w, { times: 0, told: 0, stayed: 0, said: 0 }])); const end = Date.now() + 24 * 60000; const whose = {};
for (let i = 0; i < 82 && Date.now() < end; i += 1) {
  const way = i < 2 ? 'boom' : ['slow', 'new', 'slow', 'new', 'old'][i % 5]; const file = `${out}/said.txt`; fs.writeFileSync(file, ''); const after = 9 + Math.random();
  const got = run(['launch', udid, id], { SIMCTL_CHILD_CLOSE: way, SIMCTL_CHILD_CLOSE_AFTER: after.toFixed(3), SIMCTL_CHILD_CLOSE_FILE: file, SIMCTL_CHILD_MallocScribble: '1', SIMCTL_CHILD_NSZombieEnabled: 'YES' }); const pid = Number((got.match(/: (\d+)/) || [])[1]);
  if (!pid) { say(`no pid: ${got.slice(0, 200)}`); run(['terminate', udid, id]); sleep(2); continue; } if (i > 1 && i < 5) { sleep(7); run(['io', udid, 'screenshot', `${out}/before-${i}-${way}.png`]); } whose[pid] = way;
  for (let t = 0; t < 90 && alive(pid); t += 1) sleep(0.25);
  const s = sum[way]; s.times += 1; if (alive(pid)) { s.stayed += 1; run(['terminate', udid, id]); } sleep(0.4);
  const said = fs.readFileSync(file, 'utf8'); if (/closing/.test(said)) s.said += 1; if (/notification/.test(said)) s.told += 1; if (/end/.test(said)) s.ended = (s.ended || 0) + 1;
  collect(); if (i % 15 === 14) say(`${i + 1}: reports ${fs.readdirSync(kept).length}  ${ways.map((w) => `${w} ${JSON.stringify(sum[w])}`).join('  ')}`);
}
sleep(25); collect(); const crashed = { boom: {}, old: {}, slow: {}, new: {}, other: {} }; const shown = {};
for (const f of fs.readdirSync(kept)) { try { const t = fs.readFileSync(`${kept}/${f}`, 'utf8'); const j = JSON.parse(t.slice(t.indexOf('\n'))); const w = whose[j.pid] || 'other'; const th = j.threads.find((x) => x.triggered) || j.threads[j.faultingThread]; const what = `${j.exception && j.exception.type} ${j.exception && j.exception.signal} | ${th.name || th.queue || '?'} | ${th.frames.slice(0, 7).map((x) => x.symbol || '?').join(' < ').slice(0, 460)}`; crashed[w][what] = (crashed[w][what] || 0) + 1; shown[w] = (shown[w] || 0) + 1; if (shown[w] <= 3) fs.copyFileSync(`${kept}/${f}`, `${out}/${w}-${shown[w]}.ips`); } catch (e) { say(`${f}: ${e.message}`); } }
say('done'); try { fs.writeFileSync(`${out}/launchd.txt`, run(['spawn', udid, 'log', 'show', '--last', '30m', '--style', 'compact', '--predicate', 'eventMessage CONTAINS "exited due to"']).split('\n').filter((x) => /alterrebirth/i.test(x)).slice(-150).join('\n').slice(0, 60000)); } catch {}
for (const w of [...ways, 'other']) { const s = sum[w]; say(`${w}: ${s ? `closed ${s.times} times, asked to ${s.said}, reached the notification ${s.told}, got to its end ${s.ended || 0}, did not close ${s.stayed}, ` : ''}CRASHED ${shown[w] || 0}`); for (const [k, n] of Object.entries(crashed[w])) say(`   ${n}x ${k}`); }
fs.rmSync(`${out}/said.txt`, { force: true });
