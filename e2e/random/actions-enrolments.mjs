// What managers do with enrolments, couples and the change of term (see
// actions-students.mjs for how an action is written).

/** @param {import('./world.mjs').World} w */
export const enrolmentActions = (w) => {
  const enrolment = () => w.some(`select id from enrolments where term_id in ${w.openTerms}`);
  const couple = () => w.some(`select id from class_couples where term_id in ${w.openTerms}`);
  const request = () => w.some('select id from partner_requests');

  return {
    enrol: [
      14,
      async () => {
        // Some join the very class they took a spot in.
        const spot =
          w.maybe(0.2) &&
          (await w.some(`select k.id, k.user_id, s.dance_class_id, s.term_id from spot_claims k
        join class_sessions s on s.id = k.class_session_id where k.released_at is null and s.starts_at > ${w.now}`));
        const term = spot
          ? (await w.rows(`select * from terms where id = ${spot.term_id}`))[0]
          : await w.term();
        const dance_class_id = spot ? spot.dance_class_id : (await w.danceClass()).id;
        const role = await w.roleIn(dance_class_id);
        const body = {
          user_id: spot ? spot.user_id : w.anyone(),
          dance_class_id,
          term_id: term.id,
          role,
        };
        if (w.maybe(0.3)) body.starts_on = w.dayOf(term);
        if (w.maybe(0.2)) body.ends_on = w.dayOf(term);
        if (role && w.maybe(0.4))
          body.partner = { user_id: w.anyone(), role: w.maybe(0.5) ? w.role() : null };
        return [w.manager(), 'POST', '/manager/enrolments', body];
      },
    ],
    changeEnrolment: [
      12,
      async () => {
        const e = await w.some(
          `select e.id, e.dance_class_id, t.starts_on, t.ends_on from enrolments e join terms t on t.id = e.term_id where t.id in ${w.openTerms}`,
        );
        if (!e) return null;
        const body = {};
        if (w.maybe(0.5)) body.role = await w.roleIn(e.dance_class_id);
        if (w.maybe(0.35)) body.starts_on = w.maybe(0.3) ? null : w.dayOf(e);
        if (w.maybe(0.35)) body.ends_on = w.maybe(0.4) ? null : w.dayOf(e);
        return [w.manager(), 'PUT', `/manager/enrolments/${e.id}`, body];
      },
    ],
    moveEnrolment: [
      6,
      async () => {
        const e = await enrolment();
        const dance_class_id = (await w.danceClass()).id;
        return (
          e && [
            w.manager(),
            'POST',
            `/manager/enrolments/${e.id}/move`,
            { dance_class_id, role: await w.roleIn(dance_class_id), later_terms: w.maybe(0.5) },
          ]
        );
      },
    ],
    dropEnrolment: [
      5,
      async () => {
        const e = await enrolment();
        return (
          e && [
            w.manager(),
            'DELETE',
            `/manager/enrolments/${e.id}`,
            { with_partner: w.maybe(0.4), confirm: w.maybe(0.3) },
          ]
        );
      },
    ],
    pairUp: [
      7,
      async () => {
        const p =
          await w.some(`select a.id, a.user_id, b.user_id partner_id, a.dance_class_id, a.term_id from enrolments a
        join enrolments b on a.dance_class_id = b.dance_class_id and a.term_id = b.term_id and a.user_id < b.user_id
        join dance_classes c on c.id = a.dance_class_id join disciplines d on d.id = c.discipline_id
        where a.term_id in ${w.openTerms} and d.partnered = 1 order by a.id, b.id`);
        return (
          p && [
            w.manager(),
            'POST',
            '/manager/couples',
            {
              dance_class_id: p.dance_class_id,
              term_id: p.term_id,
              user_id: p.user_id,
              partner_id: p.partner_id,
            },
          ]
        );
      },
    ],
    swapRoles: [
      3,
      async () => {
        const c = await couple();
        return c && [w.manager(), 'POST', `/manager/couples/${c.id}/swap-roles`];
      },
    ],
    splitUp: [
      2,
      async () => {
        const c = await couple();
        return c && [w.manager(), 'DELETE', `/manager/couples/${c.id}`];
      },
    ],
    approveRequest: [
      4,
      async () => {
        const r = await request();
        return (
          r && [
            w.manager(),
            'POST',
            `/manager/partner-requests/${r.id}/approve`,
            { role: w.role() },
          ]
        );
      },
    ],
    rejectRequest: [
      1,
      async () => {
        const r = await request();
        return r && [w.manager(), 'DELETE', `/manager/partner-requests/${r.id}`];
      },
    ],
    renew: [
      1.5,
      async () => {
        const terms = await w.rows(
          `select id from terms where id in ${w.openTerms} order by starts_on`,
        );
        if (terms.length < 2) return null;
        const i = w.below(terms.length - 1);
        return [
          w.manager(),
          'POST',
          `/manager/terms/${terms[i + 1].id}/renew`,
          { from_term_id: terms[i].id },
        ];
      },
    ],
    goingOn: [
      2,
      async () => [
        w.manager(),
        'PUT',
        `/manager/term-change/${(await w.term()).id}/students/${w.anyone()}`,
        { going_on: w.pick([true, true, false, null]) },
      ],
    ],
    enrolGoingOn: [
      1,
      async () => [w.manager(), 'POST', `/manager/term-change/${(await w.term()).id}/enrol`],
    ],
  };
};
