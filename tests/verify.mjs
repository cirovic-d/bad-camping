import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// npm run verify: builds the game once, runs every check and prints one line for each.
// npm run verify -- 5 12     only those checks, for work in progress
// npm run verify -- --details     also what each check measured on the way

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const wanted = args.filter((a) => /^\d+$/.test(a)).map(Number);
const details = args.includes('--details');
const scratch = mkdtempSync(join(tmpdir(), 'camping-'));
const started = Date.now();

const files = readdirSync(join(root, 'tests/checks')).filter((f) => /^\d\d-.*\.mjs$/.test(f)).sort();
const checks = [];
for (const file of files) {
  const number = Number(file.slice(0, 2));
  if (wanted.length && !wanted.includes(number)) continue;
  const url = pathToFileURL(join(root, 'tests/checks', file)).href;
  checks.push({ number, url, ...(await import(url)) });
}

function command(cmd, argv, options = {}) {
  return new Promise((done) => {
    const child = spawn(cmd, argv, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], ...options });
    let text = '';
    child.stdout.on('data', (d) => (text += d));
    child.stderr.on('data', (d) => (text += d));
    child.on('close', (code) => done({ code, text }));
  });
}

// Parts that drive a browser run one after another, because they need the machine's full
// attention to keep real time. Everything else fills the cores that are left.
let nextFile = 0;
async function runPart(check, part) {
  const out = join(scratch, `${nextFile++}.json`);
  const { text } = await command(process.execPath, [join(root, 'tests/lib/part.mjs'), check.url, JSON.stringify(part), out]);
  try {
    return JSON.parse(readFileSync(out, 'utf8')) ?? { error: 'no result' };
  } catch {
    return { error: text.trim().split('\n').slice(-6).join(' | ') || 'the process died' };
  }
}

async function lane(jobs) {
  for (let job = jobs.shift(); job; job = jobs.shift()) job.done(await runPart(job.check, job.part));
}

const needsBuild = checks.some((c) => c.browser || c.dist);
if (needsBuild) {
  const { code, text } = await command(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build']);
  if (code) {
    console.log(`FAIL  the game does not build\n${text}`);
    process.exit(1);
  }
}

const plain = [];
const browser = [];
for (const check of checks) {
  check.results = (check.parts?.() ?? [null]).map((part) => new Promise((done) => (check.browser ? browser : plain).push({ check, part, done })));
}
const cores = availableParallelism();
const lanes = [lane(browser)];
for (let i = 0; i < Math.max(1, browser.length ? cores - 2 : cores); i++) lanes.push(lane(plain));

let failed = 0;
for (const check of checks) {
  const results = await Promise.all(check.results);
  const broken = results.filter((r) => r?.error);
  const verdict = broken.length ? { pass: false, value: broken[0].error } : check.judge(results);
  if (!verdict.pass) failed++;
  console.log(`${verdict.pass ? 'PASS' : 'FAIL'}  ${String(check.number).padStart(2)} ${check.title}: ${verdict.value}`);
  for (const line of verdict.problems ?? []) console.log(`         ${line}`);
  if (details) for (const line of verdict.details ?? []) console.log(`         ${line}`);
}
await Promise.all(lanes);
rmSync(scratch, { recursive: true, force: true });
const total = checks.length;
console.log(`${total - failed} of ${total} checks passed in ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(failed ? 1 : 0);
