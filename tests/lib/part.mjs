import { writeFileSync } from 'node:fs';

// Runs one part of one check in a process of its own and leaves the result in a file.
// node tests/lib/part.mjs <check module> <part as JSON> <file for the result>

const [module, part, out] = process.argv.slice(2);
const check = await import(module);
let result;
try {
  result = await check.run(JSON.parse(part));
} catch (error) {
  result = { error: String(error?.stack ?? error) };
}
writeFileSync(out, JSON.stringify(result ?? null));
process.exit(0);
