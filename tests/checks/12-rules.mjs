import { readdirSync } from 'node:fs';
import { loadPhysics } from '../../src/sim/physics.js';

// The rules that have a right answer, each tried out in a small game of its own. The tests
// are in tests/rules/, one file per subject.

export const title = 'Rules';

const folder = new URL('../rules/', import.meta.url);

export const parts = () => readdirSync(folder).filter((f) => f.endsWith('.mjs')).sort();

export async function run(file) {
  await loadPhysics();
  const { default: tests } = await import(new URL(file, folder).href);
  const failed = [];
  for (const [name, test] of tests) {
    try {
      test();
    } catch (error) {
      failed.push(`${name}: ${String(error.message).split('\n')[0]}`);
    }
  }
  return { subject: file.replace('.mjs', ''), tests: tests.length, failed };
}

const WANTED = ['difficulty', 'drops', 'sleep', 'spoiling'];

export function judge(results) {
  const missing = WANTED.filter((w) => !results.some((r) => r.subject === w && r.tests > 0));
  const failed = results.flatMap((r) => r.failed.map((f) => `${r.subject}, ${f}`));
  const total = results.reduce((n, r) => n + r.tests, 0);
  return {
    pass: !failed.length && !missing.length,
    value: `${total - failed.length} of ${total} rule tests hold (${results.map((r) => `${r.tests} ${r.subject}`).join(', ')})`,
    problems: [...failed, ...missing.map((m) => `no tests for ${m}`)],
  };
}
