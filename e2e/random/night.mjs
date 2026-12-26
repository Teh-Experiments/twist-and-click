#!/usr/bin/env node
/**
 * Several random runs (run.mjs), some at once, with seeds of the day: every
 * third one a person at a time, the others four. Prints one line for a good
 * run and everything a bad one said, and fails if any did.
 *
 *   node e2e/random/night.mjs [--runs 9] [--at-once 3] [--steps 1000] [--first 2026122400] [--logs folder]
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const today = new Date().toISOString().slice(0, 10).replaceAll('-', '');
const { values } = parseArgs({
  options: {
    runs: { type: 'string', default: '9' },
    'at-once': { type: 'string', default: '3' },
    steps: { type: 'string', default: '1000' },
    first: { type: 'string', default: `${today}00` },
    logs: { type: 'string', default: 'e2e/test-results/random' },
  },
});
const logs = resolve(values.logs);
mkdirSync(logs, { recursive: true });

let next = 0;
let failed = 0;

await Promise.all(Array.from({ length: Number(values['at-once']) }, (_, i) => lane(8130 + i)));
console.log(`${values.runs} runs, ${failed} with problems. Every step is in ${logs}.`);
process.exitCode = failed ? 1 : 0;

/** One run after another, on its own port and database. */
async function lane(port) {
  while (next < Number(values.runs)) {
    const i = next++;
    const seed = Number(values.first) + i;
    const { code, said } = await run({
      seed,
      steps: values.steps,
      parallel: i % 3 === 0 ? 1 : 4,
      port,
      log: join(logs, `${seed}.log`),
    });
    if (code) failed++;
    console.log(code ? `\n===== Seed ${seed}\n${said}` : said.trim());
  }
}

function run(options) {
  const args = Object.entries(options).flatMap(([name, value]) => [`--${name}`, `${value}`]);
  const child = spawn('node', [fileURLToPath(new URL('run.mjs', import.meta.url)), ...args], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let said = '';
  child.stdout.on('data', (text) => (said += text));
  return new Promise((done) => child.on('close', (code) => done({ code, said })));
}
