#!/usr/bin/env node
/**
 * Lets two managers, a teacher and sixteen students loose on the example
 * school, doing things at random and, with --parallel, at the same moment,
 * while weeks go by. After every step it checks the rules a school must never
 * break (rules.mjs) and that the API never answers with an error of its own.
 * Fails when something is wrong, saying what, after which steps, and how to
 * see it again. Needs MySQL or MariaDB: docs/development.md, "Random runs".
 *
 *   node e2e/random/run.mjs [--seed 7] [--steps 600] [--parallel 4] [--port 8130] [--log file]
 */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { Chance } from './chance.mjs';
import { Checks } from './checks.mjs';
import { School } from './school.mjs';
import { World } from './world.mjs';

const { values } = parseArgs({
  options: {
    seed: { type: 'string', default: `${Math.floor(Math.random() * 1e6)}` },
    steps: { type: 'string', default: '600' },
    parallel: { type: 'string', default: '1' },
    port: { type: 'string', default: '8130' },
    log: { type: 'string' },
  },
});
const [seed, steps, parallel, port] = [values.seed, values.steps, values.parallel, values.port].map(
  Number,
);
const PAGES_EVERY = 25;
const MINUTE = 60_000;
/** An action refused this often with the same words, and never accepted, is a problem of its own. */
const TRIES = 20;

const chance = new Chance(seed);
// Any day and hour of a year: a seed meets the same ones whenever it runs.
let now = new Date(Date.UTC(2027, 0, 1) + chance.below(365 * 24 * 60) * MINUTE);
const school = new School({ port, database: `dance_random_${port}`, now });
const world = new World(school, chance);
const checks = new Checks(world);
const cron = chance.maybe(0.5);
const log = [];
const say = (line) => {
  log.push(line);
  console.log(line);
};
const counts = {};
/** What each action was told when it was refused, and how often. */
const refusals = {};
let problems = 0;
let accepted = 0;

try {
  const started = Date.now();
  await school.open();
  await world.signIn();
  await world.look();
  await checks.rules();
  tell(0);
  for (let step = 1; step <= steps; step++) await take(step);
  await visit(steps);
  const seconds = Math.round((Date.now() - started) / 1000);
  say(
    `Seed ${seed}: ${steps} steps in ${seconds} s, ${accepted} changes accepted, up to ${world.date}, ${problems} problems.`,
  );
  // Said when nobody could do anything, which would find nothing either.
  if (accepted < steps / 4) {
    problems++;
    say(`Too few changes were accepted: ${JSON.stringify(counts)}`);
  }
  // Refused every time with the same words: the API may ask for more than the run sends.
  for (const [name, said] of Object.entries(refusals)) {
    const [[words, times], ...others] = Object.entries(said);
    if (others.length || times < TRIES || Object.keys(counts[name]).some((s) => s < 300)) continue;
    problems++;
    say(`"${name}" was refused all ${times} times: ${words}`);
  }
} catch (error) {
  problems++;
  say(`The run stopped: ${error.stack}`);
} finally {
  school.close();
}

if (problems) {
  const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
    encoding: 'utf8',
    cwd: import.meta.dirname,
  }).trim();
  say(
    `To see it again, at commit ${commit}: pnpm random --seed ${seed} --steps ${steps} --parallel ${parallel}`,
  );
  say(`With fewer --steps it stops there, and leaves the database dance_random_${port} as it was.`);
  process.exitCode = 1;
}
if (values.log) writeFileSync(values.log, `${log.join('\n')}\n`);

/** Time passes, somebody does something (or several people at once), and everything is looked at. */
async function take(step) {
  const jump = chance.maybe(0.03);
  now = new Date(+now + (jump ? 1 + chance.below(4 * 24 * 60) : 1 + chance.below(40)) * MINUTE);
  school.setClock(now);
  await world.look();
  if (cron && (jump || chance.maybe(0.05))) school.artisan('schedule:run');

  const requests = [];
  while (requests.length < parallel) {
    // Two people often want the very same thing, or one presses twice.
    if (requests.length && chance.maybe(0.35)) {
      requests.push(requests.at(-1));
      continue;
    }
    const name = chance.weighted(
      Object.fromEntries(Object.entries(world.actions).map(([key, [often]]) => [key, often])),
    );
    const request = await world.actions[name][1]();
    if (request) requests.push([name, ...request]);
  }
  const answers = await Promise.all(requests.map(([, who, ...request]) => who.ask(...request)));
  answers.forEach((answer, i) => {
    const [name] = requests[i];
    counts[name] ??= {};
    counts[name][answer.status] = (counts[name][answer.status] ?? 0) + 1;
    if (answer.status < 300) accepted++;
    checks.answer(answer);
    const { status, method, path, body, email } = answer;
    const refusal = status < 400 ? '' : ` ${answer.answer?.message ?? ''}`;
    if (refusal) {
      refusals[name] ??= {};
      refusals[name][status + refusal] = (refusals[name][status + refusal] ?? 0) + 1;
    }
    log.push(
      `${step} ${now.toISOString().slice(0, 16)} ${email} ${method} ${path} ${JSON.stringify(body) ?? ''} -> ${status}${refusal}`,
    );
  });
  await world.look();
  await checks.rules();
  tell(step);
  if (requests.some(([name]) => name === 'activate')) await world.signBackIn();
  if (step % PAGES_EVERY === 0) await visit(step);
}

async function visit(step) {
  await checks.everyPage();
  tell(step);
}

/** Says what was just found, with the steps before it. */
function tell(step) {
  for (const { what, detail } of checks.news()) {
    problems++;
    const before = log.filter((line) => /^\d+ /.test(line)).slice(-4 * parallel);
    say(
      `\nPROBLEM after step ${step}: ${what}\n  ${detail}\n  The last steps:\n    ${before.join('\n    ')}`,
    );
  }
}
