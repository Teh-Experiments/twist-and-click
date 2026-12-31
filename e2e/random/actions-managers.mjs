// What managers do with the students in the random run: absences, open spots,
// visitors, recoveries and pauses. As in actions-students.mjs.

/** @param {import('./world.mjs').World} w */
export const managerActions = (w) => ({
  managerAbsence: [
    6,
    async () => {
      const s = await w.session();
      return (
        s && [
          w.manager(),
          'POST',
          `/manager/sessions/${s.id}/absences`,
          { user_id: await w.classmate(s.id) },
        ]
      );
    },
  ],
  dropAbsence: [
    5,
    async () => {
      const a = await w.some(
        `select a.id from absences a join class_sessions s on s.id = a.class_session_id where s.date >= ${w.today} - interval 20 day`,
      );
      return a && [w.manager(), 'DELETE', `/manager/absences/${a.id}`];
    },
  ],
  cover: [
    8,
    async () => {
      // Somebody from the list the manager sees, where the date is short of a role.
      for (let i = 0; i < 6; i++) {
        const s = await w.session();
        if (!s) continue;
        const { answer } = await w.managers[0].ask('GET', `/manager/sessions/${s.id}/cover`);
        if (!answer?.data?.missing) continue;
        const user = w.maybe(0.8) ? w.pick(answer.data.students)?.id : w.anyone();
        return (
          user && [
            w.manager(),
            'POST',
            `/manager/sessions/${s.id}/cover`,
            { user_id: user, notify: w.maybe(0.2) },
          ]
        );
      }
      return null;
    },
  ],
  dropSpot: [
    2,
    async () => {
      const k = await w.some(
        'select id from spot_claims where released_at is null order by id desc limit 20',
      );
      return k && [w.manager(), 'DELETE', `/manager/spots/${k.id}`];
    },
  ],
  addVisitor: [
    4,
    async () => {
      const s = await w.session();
      return (
        s && [
          w.manager(),
          'POST',
          `/manager/sessions/${s.id}/visitors`,
          {
            name: `Visitor${w.below(50)}`,
            role: w.pick(['leader', 'follower', 'both', null]),
            note: w.maybe(0.3) ? 'From another city' : null,
            price: w.maybe(0.3) ? w.below(20) : null,
          },
        ]
      );
    },
  ],
  dropVisitor: [
    2,
    async () => {
      const v = await w.some('select id from session_visitors');
      return v && [w.manager(), 'DELETE', `/manager/visitors/${v.id}`];
    },
  ],
  useRecovery: [
    4,
    () => [
      w.manager(),
      'POST',
      `/manager/students/${w.anyone()}/recoveries`,
      { used_on: w.day(w.below(20) - 10) },
    ],
  ],
  dropRecovery: [
    2,
    async () => {
      const r = await w.some('select id from recovery_uses');
      return r && [w.manager(), 'DELETE', `/manager/recoveries/${r.id}`];
    },
  ],
  pause: [
    4,
    () => [
      w.manager(),
      'POST',
      `/manager/students/${w.anyone()}/pauses`,
      w.days(w.below(40) - 5, 30, 0.3),
    ],
  ],
  changePause: [
    2,
    async () => {
      const p = await w.some('select id from student_pauses');
      return p && [w.manager(), 'PUT', `/manager/pauses/${p.id}`, w.days(w.below(40) - 5, 30, 0.3)];
    },
  ],
  dropPause: [
    3,
    async () => {
      const p = await w.some('select id from student_pauses');
      return p && [w.manager(), 'DELETE', `/manager/pauses/${p.id}`];
    },
  ],
  addStudent: [
    1,
    () => {
      const name = `New${w.below(1e6)}`;
      return [
        w.manager(),
        'POST',
        '/manager/students',
        { name, email: `${name}@demo.example`, active: true },
      ];
    },
  ],
  activate: [
    3,
    async () => {
      const [user] = await w.rows(
        `select id, name, email, active from users where id = ${w.anyone()}`,
      );
      return [
        w.manager(),
        'PUT',
        `/manager/students/${user.id}`,
        { name: user.name, email: user.email, active: !user.active || w.maybe(0.6) },
      ];
    },
  ],
});
