import { spawn } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FILE_MS = 300000; // a file that runs longer than this is treated as hung

/** Reads --dt=0.01 or --dt 0.01, file filters, and node:test flags. */
function parse(argv) {
  const files = [], pass = [];
  let dt = process.env.EUCSY_DT || '';
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dt') { dt = argv[++i] ?? ''; continue; }
    if (a.startsWith('--dt=')) { dt = a.slice(5); continue; }
    if (a.startsWith('--test-')) { pass.push(a); if (!a.includes('=') && argv[i + 1] && !argv[i + 1].startsWith('-')) pass.push(argv[++i]); continue; }
    files.push(a);
  }
  if (dt !== '' && !(Number(dt) > 0)) throw new Error(`bad --dt ${dt}`);
  return { dt, files, pass };
}

function allTests() {
  const dir = join(root, 'tests');
  return readdirSync(dir).filter((n) => n.endsWith('.test.js')).map((n) => join('tests', n));
}

function chosen(filters) {
  const all = allTests();
  const list = !filters.length ? all : all.filter((f) => filters.some((q) => f.replaceAll('\\', '/').includes(q.replaceAll('\\', '/')) || f.endsWith(q)));
  // Longer files first, so a free core picks up the remaining long rides at once.
  return list.sort((a, b) => statSync(join(root, b)).size - statSync(join(root, a)).size || a.localeCompare(b));
}

const { dt, files: filters, pass } = parse(process.argv.slice(2));
const queue = chosen(filters);
if (!queue.length) { console.error('no test files'); process.exit(1); }

const env = { ...process.env };
if (dt) env.EUCSY_DT = String(dt);

const cores = Math.max(1, Math.min(availableParallelism(), queue.length));
let next = 0, left = queue.length, failed = 0, passed = 0;
const t0 = Date.now();
const running = new Set();

function nameOf(file) {
  return relative(root, file).replaceAll('\\', '/');
}

function report({ file, status, stdout, stderr, timedOut }) {
  const name = nameOf(file);
  const text = `${stdout}${stderr}`.trimEnd();
  if (text) console.log(text);
  if (timedOut) console.log(`timed out after ${FILE_MS / 1000} s`);
  if (status === 0) { passed++; console.log(`ok ${name}`); }
  else { failed++; console.log(`not ok ${name}`); }
}

function finish(code) {
  for (const child of running) child.kill('SIGKILL');
  process.exit(code);
}

function done() {
  left--;
  if (left === 0) {
    console.log(`# files ${passed + failed}, pass ${passed}, fail ${failed}, ${((Date.now() - t0) / 1000).toFixed(1)} s, workers ${cores}${dt ? `, dt ${dt}` : ''}`);
    process.exit(failed ? 1 : 0);
  }
  launch();
}

function launch() {
  while (running.size < cores && next < queue.length) {
    const file = join(root, queue[next++]);
    console.log(`run ${nameOf(file)}`);
    const child = spawn(process.execPath, ['--test', ...pass, file], { env, windowsHide: true });
    running.add(child);
    let stdout = '', stderr = '', timedOut = false, closed = false;
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, FILE_MS);
    const end = (status, extra = '') => {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      running.delete(child);
      report({ file, status: timedOut ? 1 : (status ?? 1), stdout, stderr: stderr + extra, timedOut });
      done();
    };
    child.on('error', (err) => end(1, String(err)));
    child.on('close', (status) => end(status));
  }
}

process.on('SIGINT', () => finish(130));
process.on('SIGTERM', () => finish(143));

console.log(`# ${queue.length} files, ${cores} workers`);
launch();
