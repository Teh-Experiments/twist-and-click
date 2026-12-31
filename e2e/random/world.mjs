// Who is at the school and what there is to do something with: what the
// actions of the random run pick from.
import { enrolmentActions } from './actions-enrolments.mjs';
import { managerActions } from './actions-managers.mjs';
import { studentActions } from './actions-students.mjs';
import { timetableActions } from './actions-timetable.mjs';
import { Person } from './person.mjs';

const DAY = 86_400_000;
const STUDENTS = 16;

export class World {
  /**
   * @param {import('./school.mjs').School} school
   * @param {import('./chance.mjs').Chance} chance
   */
  constructor(school, chance) {
    this.school = school;
    this.chance = chance;
    this.actions = {
      ...studentActions(this),
      ...managerActions(this),
      ...enrolmentActions(this),
      ...timetableActions(this),
    };
  }

  /** Two managers, a teacher and some of the students sign in. */
  async signIn() {
    // The example school's people can't log in, and it has one manager.
    await this.school.db.all([
      `insert into users (name, email, password, role, created_at, updated_at)
        select 'Second Manager', 'manager2@example.com', password, role, created_at, updated_at from users where email = 'manager@example.com'`,
      `update users u join users m on m.email = 'manager@example.com' set u.password = m.password`,
    ]);
    const users = await this.rows(`select id, email from users where role = 'student' order by id`);
    this.people = new Map(users.map((u) => [u.id, u.email]));
    this.signed = new Map();
    // The first is the example school's own student, with a year of classes behind.
    for (const { id, email } of users.slice(0, STUDENTS)) {
      this.signed.set(id, await new Person(this.school.url, email).signIn());
    }
    this.managers = [];
    for (const email of ['manager@example.com', 'manager2@example.com']) {
      this.managers.push(await new Person(this.school.url, email).signIn());
    }
    this.teacher = await new Person(this.school.url, 'teacher@example.com').signIn();
    const [{ last }] = await this.rows('select max(last_activity) last from sessions');
    if (last !== Math.floor(this.school.now / 1000))
      throw new Error('The API does not follow the clock of the run.');
  }

  /** Reads what the clock says at the school, whose time zone people change. */
  async look() {
    const [{ timezone }] = await this.rows('select timezone from settings');
    const active = await this.rows(
      `select id from users where active = 1 and id in (${[...this.signed.keys()]})`,
    );
    this.active = active.map(({ id }) => id);
    this.students = this.active.join(', ') || '0';
    this.timezone = timezone;
    this.date = this.school.now.toLocaleDateString('en-CA', { timeZone: timezone });
    this.now = `'${this.school.now.toISOString().slice(0, 19).replace('T', ' ')}'`;
    this.today = `'${this.date}'`;
    /** The terms not over yet. */
    this.openTerms = `(select id from terms where ends_on >= ${this.today})`;
  }

  /** Whoever was signed out when a manager deactivated them signs in again. */
  async signBackIn() {
    for (const id of this.active) {
      const person = this.signed.get(id);
      if (!(await person.signedIn())) await person.signIn();
    }
  }

  below(count) {
    return this.chance.below(count);
  }
  pick(list) {
    return this.chance.pick(list);
  }
  maybe(probability) {
    return this.chance.maybe(probability);
  }

  rows(query) {
    return this.school.db.rows(query);
  }

  /** One of the rows of a query, or null. By its first column unless it says so, so a seed always finds the same. */
  async some(query) {
    const rows = await this.rows(/order by/.test(query) ? query : `${query} order by 1`);
    return rows.length ? this.pick(rows) : null;
  }

  manager() {
    return this.maybe(0.8) ? this.managers[0] : this.managers[1];
  }
  /** The id of a student who is signed in. */
  student() {
    return this.pick(this.active.length ? this.active : [...this.signed.keys()]);
  }
  /** The id of any student, more often of those who do things. */
  anyone() {
    return this.maybe(0.7) ? this.student() : this.pick([...this.people.keys()]);
  }
  as(id) {
    return this.signed.get(id);
  }
  email(id) {
    return this.people.get(id);
  }

  /** The id of someone in the class of a date, or now and then of anyone. */
  async classmate(session) {
    const e = await this.some(`select e.id, e.user_id from enrolments e join class_sessions s
      on s.dance_class_id = e.dance_class_id and s.term_id = e.term_id where s.id = ${session}`);
    return e && this.maybe(0.8) ? e.user_id : this.anyone();
  }

  /** The role someone would be given in a class: none where the dance has no roles, with a mistake now and then. */
  async roleIn(classId) {
    if (this.maybe(0.1)) return this.role();
    const [{ partnered }] = await this.rows(
      `select d.partnered from dance_classes c join disciplines d on d.id = c.discipline_id where c.id = ${classId}`,
    );
    return partnered ? this.pick(['leader', 'leader', 'follower', 'follower', 'both']) : null;
  }
  role() {
    return this.pick(['leader', 'follower', 'both', 'leader', 'follower', null]);
  }
  hour() {
    return this.pick(['18:00', '19:00', '19:30', '20:00', '20:15', '21:00', '23:30']);
  }
  /** The day so many days after another (today). */
  day(count, from = this.date) {
    return new Date(Date.parse(from) + count * DAY).toISOString().slice(0, 10);
  }
  /** Some days from the one so far from today, sometimes without an end. */
  days(from, most, endless = 0) {
    const starts_on = this.day(from);
    return {
      starts_on,
      ends_on: this.maybe(endless) ? null : this.day(this.below(most), starts_on),
    };
  }

  /** A day of a term, now and then one just outside it. */
  dayOf(term) {
    const length = (Date.parse(term.ends_on) - Date.parse(term.starts_on)) / DAY;
    return this.day(this.below(length + 4) - 2, term.starts_on);
  }

  danceClass() {
    return this.some('select * from dance_classes');
  }
  room() {
    return this.some('select id from rooms');
  }
  term() {
    return this.some(`select * from terms where id in ${this.openTerms}`);
  }
  /** A date of the teacher's own classes. */
  lesson() {
    return this
      .some(`select s.id from class_sessions s join class_teacher t on t.dance_class_id = s.dance_class_id
      join users u on u.id = t.user_id where u.email = '${this.teacher.email}' and abs(datediff(s.date, ${this.today})) < 8`);
  }
  /** A date of today or, more often, of the days ahead. */
  session(ahead = 25) {
    return ahead && this.maybe(0.6)
      ? this.some(
          `select id from class_sessions where starts_at > ${this.now} and date < ${this.today} + interval ${ahead} day`,
        )
      : this.some(`select id from class_sessions where date = ${this.today}`);
  }
}
