// What managers do with the timetable and the settings (see
// actions-students.mjs for how an action is written).

/** @param {import('./world.mjs').World} w */
export const timetableActions = (w) => {
  const minutes = () => w.pick([60, 75, 90]);
  const oneDate = async (body) => {
    const s = await w.session();
    return s && [w.manager(), 'PATCH', `/manager/sessions/${s.id}`, body];
  };
  const holiday = () => ({ name: 'Holiday', ...w.days(w.below(40), 4), notify: w.maybe(0.3) });
  const holidays = () => w.some('select id from holidays');

  return {
    cancelDate: [4, () => oneDate({ status: 'cancelled', notify: w.maybe(0.3) })],
    bringBackDate: [
      5,
      async () => {
        const s = await w.some(
          `select id from class_sessions where status = 'cancelled' and coalesce(cancel_reason, '') <> 'holiday' and starts_at > ${w.now}`,
        );
        return (
          s && [
            w.manager(),
            'PATCH',
            `/manager/sessions/${s.id}`,
            { status: 'scheduled', notify: w.maybe(0.3) },
          ]
        );
      },
    ],
    blockSpots: [1, () => oneDate({ open_spots_blocked: w.maybe(0.3) })],
    changeDate: [
      4,
      async () => {
        const s = await w.session();
        return (
          s && [
            w.manager(),
            'PUT',
            `/manager/sessions/${s.id}/times`,
            {
              starts_at: w.hour(),
              duration_minutes: minutes(),
              room_id: (await w.room()).id,
              notify: w.maybe(0.2),
            },
          ]
        );
      },
    ],
    changeTeachers: [
      2,
      async () => {
        const s = await w.session();
        const teacher = await w.some("select id from users where role = 'teacher'");
        return (
          s && [
            w.manager(),
            'PUT',
            `/manager/sessions/${s.id}/teachers`,
            {
              teacher_ids: w.maybe(0.5) ? [teacher.id] : [],
              teacher_name: w.maybe(0.3) ? 'Zoe' : null,
              notify: w.maybe(0.2),
            },
          ]
        );
      },
    ],

    addClass: [
      2,
      async () => {
        const level = await w.some('select id, discipline_id from levels');
        const body = {
          discipline_id: level.discipline_id,
          level_id: level.id,
          room_id: (await w.room()).id,
          weekday: 1 + w.below(7),
          starts_at: w.hour(),
          duration_minutes: 60,
        };
        if (w.maybe(0.4)) body.from = w.day(w.below(30));
        return [w.manager(), 'POST', '/manager/classes', body];
      },
    ],
    changeClass: [
      5,
      async () => {
        const c = await w.danceClass();
        const body = {
          discipline_id: c.discipline_id,
          level_id: c.level_id,
          room_id: w.maybe(0.7) ? c.room_id : (await w.room()).id,
          weekday: w.maybe(0.7) ? c.weekday : 1 + w.below(7),
          starts_at: w.maybe(0.7) ? c.starts_at.slice(0, 5) : w.hour(),
          duration_minutes: w.maybe(0.7) ? c.duration_minutes : minutes(),
          active: w.maybe(0.93),
          confirm: w.maybe(0.7),
          notify: w.maybe(0.2),
        };
        if (w.maybe(0.4)) body.from = w.day(w.below(40));
        return [w.manager(), 'PUT', `/manager/classes/${c.id}`, body];
      },
    ],
    dropChange: [
      1,
      async () => {
        const c = await w.some('select dance_class_id id from class_schedule_changes');
        return (
          c && [
            w.manager(),
            'DELETE',
            `/manager/classes/${c.id}/schedule-change`,
            { confirm: w.maybe(0.7) },
          ]
        );
      },
    ],
    dropClass: [
      0.5,
      async () => {
        // Mostly one not held yet: any other is always refused.
        const c = w.maybe(0.8)
          ? await w.some(`select c.id from dance_classes c where not exists (select 1
              from class_sessions s where s.dance_class_id = c.id and s.starts_at <= ${w.now})`)
          : await w.danceClass();
        return c && [w.manager(), 'DELETE', `/manager/classes/${c.id}`, { confirm: true }];
      },
    ],

    addHoliday: [2, () => [w.manager(), 'POST', '/manager/holidays', holiday()]],
    changeHoliday: [
      1,
      async () => {
        const h = await holidays();
        return h && [w.manager(), 'PUT', `/manager/holidays/${h.id}`, holiday()];
      },
    ],
    dropHoliday: [
      2.5,
      async () => {
        const h = await holidays();
        return h && [w.manager(), 'DELETE', `/manager/holidays/${h.id}`];
      },
    ],

    addTerm: [
      0.6,
      async () => {
        const [{ last }] = await w.rows('select max(ends_on) last from terms');
        const starts = w.day(1 + w.below(10), last);
        return [
          w.manager(),
          'POST',
          '/manager/terms',
          {
            name: `Term from ${starts}`,
            starts_on: starts,
            ends_on: w.day(30 + w.below(60), starts),
            period: w.pick(['monthly', 'quarterly']),
          },
        ];
      },
    ],
    changeTerm: [
      2,
      async () => {
        const t = await w.term();
        const began = t.starts_on <= w.day(0);
        const body = {
          name: t.name,
          starts_on: began ? t.starts_on : w.day(w.below(9) - 4, t.starts_on),
          ends_on: w.day(w.below(11) - 5, t.ends_on),
          period: t.period,
          confirm: w.maybe(0.7),
        };
        // How many students a class takes in it, or as many as its room again.
        const limited = w.maybe(0.4) && (await w.some('select id from dance_classes'));
        if (limited)
          body.limits = [
            { dance_class_id: limited.id, max_students: w.maybe(0.8) ? 1 + w.below(30) : null },
          ];
        return [w.manager(), 'PUT', `/manager/terms/${t.id}`, body];
      },
    ],

    partnered: [
      0.5,
      async () => {
        const d = await w.some('select id, name from disciplines');
        return [
          w.manager(),
          'PUT',
          `/manager/disciplines/${d.id}`,
          { name: d.name, partnered: w.maybe(0.7) },
        ];
      },
    ],
    settings: [
      1.5,
      () => [
        w.manager(),
        'PUT',
        '/manager/settings',
        w.pick([
          { absence_notice_hours: w.pick([4, 6, 12, 24]) },
          { recovery_days: w.pick([null, 14, 30]) },
          { max_absences_per_term: w.pick([null, 3, 10]) },
          { open_spots_enabled: w.maybe(0.8) },
          { timezone: w.pick(['Europe/Madrid', 'Europe/London', 'America/Santiago']) },
        ]),
      ],
    ],
  };
};
