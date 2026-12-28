// What the random run looks at after each step: the rules, the classes already
// held, and now and then every page and each student's recoveries.
import { rules } from './rules.mjs';

/** How many times the same rule is told; one mistake often breaks it at every step after it. */
const TOLD = 3;

export class Checks {
  /** @param {import('./world.mjs').World} world */
  constructor(world) {
    this.world = world;
    this.seen = new Set();
    this.told = {};
    this.found = [];
    /** The classes a manager edited (rules-attendance.mjs). */
    this.edited = new Set([0]);
    /** When the school last changed its time zone: before the first class. */
    this.zoned = "'1970-01-01'";
  }

  report(what, detail) {
    const key = `${what} ${detail}`;
    if (this.seen.has(key)) return;
    this.seen.add(key);
    this.told[what] = (this.told[what] ?? 0) + 1;
    if (this.told[what] <= TOLD) this.found.push({ what, detail });
  }

  /** What was found since the last time it was asked. */
  news() {
    return this.found.splice(0);
  }

  /** An answer the app should never give. */
  answer({ status, method, path, body, answer, text, email }) {
    const edited = status < 300 && method !== 'GET' && /^\/manager\/classes\/(\d+)/.exec(path);
    if (edited) this.edited.add(Number(edited[1]));
    if (status < 500 && status !== 405) return;
    const said = answer?.message ? `${answer.message} (${answer.file}:${answer.line})` : text;
    this.report(
      `${status} from ${method} ${path.replace(/\d+/g, 'N')}`,
      `${email} ${path} ${JSON.stringify(body) ?? ''}: ${said.slice(0, 600)}`,
    );
  }

  /** The rules, and that no class already held is gone or moved. */
  async rules() {
    const { now, today } = this.world;
    // Another time zone moves every hour, today's too.
    const sameZone = this.timezone === this.world.timezone;
    if (this.timezone && !sameZone) this.zoned = now;
    const held = (until) => `select count(*) dates, sum(crc32(concat(id, starts_at, date))) sum
      from class_sessions where starts_at <= ${until}`;
    const queries = rules(now, today, [...this.edited].join(', '), this.zoned);
    const names = Object.keys(queries);
    const answers = await this.world.school.db.all([
      ...Object.values(queries),
      held(this.heldUntil ?? now),
      held(now),
    ]);
    names.forEach((name, i) => answers[i].forEach((row) => this.report(name, JSON.stringify(row))));
    const [before, after] = answers.slice(-2).map(([row]) => JSON.stringify(row));
    if (this.held && this.held !== before && sameZone) {
      this.report('Classes already held changed', `${this.held} became ${before}`);
    }
    this.held = after;
    this.heldUntil = now;
    this.timezone = this.world.timezone;
  }

  /** Opens the pages of a manager, the teacher and a student, and adds up everybody's recoveries. */
  async everyPage() {
    const { world: w } = this;
    const user = w.student();
    const danceClass = (await w.danceClass()).id;
    const term = (await w.term()).id;
    const session = (await w.session())?.id;
    const from = w.day(w.below(20) - 5);
    const dates = `/sessions?from=${from}&to=${w.day(13, from)}`;
    const [manager] = w.managers;
    const visits = [
      ...[
        '/dashboard',
        `/stats?term_id=${term}`,
        '/stats/income',
        `/stats/students/${user}`,
        `/stats/classes/${danceClass}?term_id=${term}`,
        `/students?term_id=${term}`,
        `/students/${user}`,
        `/students/${user}/absences`,
        '/students/drifting',
        '/term-change',
        '/partner-requests',
        dates,
        '/classes',
        `/classes/${danceClass}/enrolments?term_id=${term}`,
        '/terms',
        `/class-limits?term_id=${term}`,
        `/classes/${danceClass}/waitlist`,
        `/terms/${term}/enrolments`,
        '/holidays',
        ...(session ? [`/sessions/${session}`, `/sessions/${session}/cover`] : []),
      ].map((path) => manager.ask('GET', `/manager${path}`)),
      ...[dates, ...(session ? [`/sessions/${session}`] : [])].map((path) =>
        w.teacher.ask('GET', `/teacher${path}`),
      ),
      ...[
        dates,
        '/classes',
        '/classes/overview',
        `/classes/${danceClass}`,
        '/absences',
        '/spots',
        '/spot-alerts',
        '/progress',
        '/levels',
        '/partner-requests',
        '/achievements',
        '/challenges',
        '/term-summary',
      ].map((path) => w.as(user).ask('GET', `/student${path}`)),
    ];
    (await Promise.all(visits)).forEach((answer) => this.answer(answer));

    for (const id of w.signed.keys()) {
      const { answer: r } = await manager.ask('GET', `/manager/students/${id}/absences`);
      const used = Math.min(r.recoveries_used, r.recoveries_earned);
      if (
        r.recoveries + r.recoveries_expired + used !== r.recoveries_earned ||
        r.recoveries !== r.available_recoveries.length
      ) {
        const { recoveries, recoveries_expired, recoveries_used, recoveries_earned } = r;
        this.report(
          "A student's recoveries don't add up",
          JSON.stringify({
            id,
            recoveries,
            recoveries_expired,
            recoveries_used,
            recoveries_earned,
          }),
        );
      }
    }
  }
}
