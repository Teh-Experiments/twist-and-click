// What students and teachers do in the random run. Each action has how often it
// happens and what it sends, which is nothing when the school has nobody or
// nothing for it just then.
const ENROLLED = `class_sessions s join enrolments e on e.dance_class_id = s.dance_class_id
  and e.term_id = s.term_id where e.user_id =`;

/** @param {import('./world.mjs').World} w */
export const studentActions = (w) => ({
  sayAbsent: [
    14,
    async () => {
      const user = w.student();
      const days = w.maybe(0.5) ? 1 : 20;
      const s = await w.some(
        `select s.id from ${ENROLLED} ${user} and s.starts_at > ${w.now} and s.date < ${w.today} + interval ${days} day`,
      );
      return s && [w.as(user), 'POST', `/student/sessions/${s.id}/absence`];
    },
  ],
  sayAway: [
    2,
    async () => {
      const user = w.student();
      const dates = await w.rows(
        `select distinct s.id from ${ENROLLED} ${user} and s.starts_at > ${w.now} and s.date < ${w.today} + interval 14 day order by s.id`,
      );
      return (
        dates.length && [
          w.as(user),
          'POST',
          '/student/absences',
          { session_ids: dates.slice(0, 1 + w.below(4)).map((s) => s.id) },
        ]
      );
    },
  ],
  comeAfterAll: [
    6,
    async () => {
      const a =
        await w.some(`select a.id, a.user_id, a.class_session_id from absences a join class_sessions s on s.id = a.class_session_id
      where s.starts_at > ${w.now} and a.user_id in (${w.students})`);
      return a && [w.as(a.user_id), 'DELETE', `/student/sessions/${a.class_session_id}/absence`];
    },
  ],
  takeSpot: [
    14,
    async () => {
      // Most look at which spots there are for them, as on their page.
      for (let i = 0; i < 10; i++) {
        const user = w.student();
        const { answer } = await w.as(user).ask('GET', '/student/spots');
        if (answer?.available?.length)
          return [w.as(user), 'POST', `/student/sessions/${w.pick(answer.available).id}/spot`];
      }
      const s = await w.session(0);
      return s && [w.as(w.student()), 'POST', `/student/sessions/${s.id}/spot`];
    },
  ],
  leaveSpot: [
    4,
    async () => {
      const k =
        await w.some(`select k.id, k.user_id, k.class_session_id from spot_claims k join class_sessions s on s.id = k.class_session_id
      where k.released_at is null and s.starts_at > ${w.now} and k.user_id in (${w.students})`);
      return k && [w.as(k.user_id), 'DELETE', `/student/sessions/${k.class_session_id}/spot`];
    },
  ],
  spotAlert: [
    2,
    async () => [
      w.as(w.student()),
      'PUT',
      `/student/spot-alerts/${(await w.danceClass()).id}`,
      { enabled: w.maybe(0.7) },
    ],
  ],
  goal: [
    1,
    async () => {
      const t = await w.some(`select id from terms where ${w.today} between starts_on and ends_on`);
      const goal = { classes: 1 + w.below(30), term_id: t?.id };
      return t && [w.as(w.student()), 'PUT', '/student/goal', goal];
    },
  ],
  askPartner: [
    5,
    async () => {
      const user = w.student();
      const e = await w.some(
        `select id, dance_class_id, term_id from enrolments where user_id = ${user} and term_id in ${w.openTerms}`,
      );
      return (
        e && [
          w.as(user),
          'POST',
          '/student/partner-requests',
          { dance_class_id: e.dance_class_id, term_id: e.term_id, email: w.email(w.student()) },
        ]
      );
    },
  ],
  answerPartner: [
    4,
    async () => {
      const r =
        await w.some(`select r.id, u.id user_id from partner_requests r join users u on u.email = r.partner_email
      where r.status = 'pending' and u.id in (${w.students})`);
      return (
        r && [w.as(r.user_id), 'PUT', `/student/partner-requests/${r.id}`, { accept: w.maybe(0.8) }]
      );
    },
  ],
  dropRequest: [
    1,
    async () => {
      const r = await w.some(
        `select id, user_id from partner_requests where user_id in (${w.students})`,
      );
      return r && [w.as(r.user_id), 'DELETE', `/student/partner-requests/${r.id}`];
    },
  ],

  teacherNoShow: [
    2,
    async () => {
      const s = await w.lesson();
      return (
        s && [
          w.teacher,
          'POST',
          `/teacher/sessions/${s.id}/no-shows`,
          { user_id: await w.classmate(s.id) },
        ]
      );
    },
  ],
  teacherNotice: [
    2,
    async () => {
      const s = await w.lesson();
      return (
        s && [
          w.teacher,
          'POST',
          `/teacher/sessions/${s.id}/absences`,
          { user_id: await w.classmate(s.id) },
        ]
      );
    },
  ],
  teacherAway: [
    2,
    async () => {
      const s = await w.lesson();
      return s && [w.teacher, w.maybe(0.6) ? 'POST' : 'DELETE', `/teacher/sessions/${s.id}/away`];
    },
  ],

});
