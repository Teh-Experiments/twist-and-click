// What the random run looks at after each step: the rules, the classes already
// held, and now and then every page and each student's recoveries.
import { JOINED } from './rules-attendance.mjs';
import { rules } from './rules.mjs';

/** How many times the same rule is told; one mistake often breaks it at every step after it. */
const TOLD = 3;
/** For what never happened in the run, as SQL. */
const LONG_AGO = "'1970-01-01'";

export class Checks {
  /** @param {import('./world.mjs').World} world */
  constructor(world) {
    this.world = world;
    this.seen = new Set();
    this.told = {};
    this.found = [];
    /** When each class last changed its day, its hour or whether it is open (rules-attendance.mjs). */
    this.moved = new Map([[0, LONG_AGO]]);
    /** What each class was at the last look, to see that. */
    this.classes = new Map();
    /** When each student joined their class, by enrolment, as it was first seen. */
    this.joinedFirst = new Map();
    /** When whoever was in each class and term at the last look joined it. */
    this.places = new Map();
    /** Only those the table would now say joined later (rules-attendance.mjs). */
    this.joined = new Map([[0, LONG_AGO]]);
    /** When the school last changed its time zone: before the first class. */
    this.zoned = LONG_AGO;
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
    await this.lookAtClasses();
    await this.lookAtEnrolments();
    const queries = rules(now, today, this.moved, this.zoned, this.joined);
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

  /** Notes the classes that are not when they were, or won't be from a date on. */
  async lookAtClasses() {
    const { world } = this;
    const classes = await world.rows(
      `select c.id, concat_ws(' ', c.weekday, c.starts_at, c.duration_minutes, c.active,
        w.from_date, w.weekday, w.starts_at, w.duration_minutes) hours
        from dance_classes c left join class_schedule_changes w on w.dance_class_id = c.id`,
    );
    for (const { id, hours } of classes) {
      if (this.classes.has(id) && this.classes.get(id) !== hours) this.moved.set(id, world.now);
      this.classes.set(id, hours);
    }
  }

  /**
   * Notes when the students of each class joined it: deleting an enrolment that
   * is over can take that away. A new one of someone already in the class at the
   * last look goes on from there; whoever had left altogether joins again.
   */
  async lookAtEnrolments() {
    const enrolments = await this.world.rows(
      `select e.id, concat_ws(' ', e.user_id, e.dance_class_id, e.term_id) place, ${JOINED('e')} joined
        from enrolments e join terms t on t.id = e.term_id where t.ends_on >= ${this.world.today}`,
    );
    const places = new Map();
    for (const { id, place, joined } of enrolments) {
      if (!this.joinedFirst.has(id)) {
        this.joinedFirst.set(id, [joined, this.places.get(place) ?? joined].sort()[0]);
      }
      const first = this.joinedFirst.get(id);
      places.set(place, [first, places.get(place) ?? first].sort()[0]);
      if (first !== joined) this.joined.set(id, `'${first}'`);
    }
    this.places = places;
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
