// The rules about who comes to which date: absences, spots, pauses (rules.mjs).

/** Every enrolment, with the days it really covers. */
export const ENROLMENTS = `(select e.*, greatest(coalesce(e.starts_on, t.starts_on), t.starts_on) first_day,
  least(coalesce(e.ends_on, t.ends_on), t.ends_on) last_day, t.starts_on term_from, t.ends_on term_to
  from enrolments e join terms t on t.id = e.term_id)`;
const E = ENROLMENTS;

/** The spots people hold on dates still to come: `k` the spot, `s` its date. */
const SPOTS = 'spot_claims k join class_sessions s on s.id = k.class_session_id';
const OPEN = 'k.released_at is null and s.starts_at';
const IN_CLASS = `e.dance_class_id = s.dance_class_id and e.term_id = s.term_id
  and s.date between e.first_day and e.last_day`;

/** The moment noted for an id, as SQL, or else another one. */
const at = (moments, id, otherwise) =>
  `case ${id} ${[...moments].map(([key, moment]) => `when ${key} then ${moment}`).join(' ')} else ${otherwise} end`;

/** When a class last moved, as SQL: long ago when it never did. */
const movedAt = (moved, id) => at(moved, id, "'1970-01-01'");

/** When a student joined a class that term, as SQL: a change of role after a class held is a new enrolment. */
export const JOINED = (e) =>
  `(select min(j.created_at) from enrolments j where j.user_id = ${e}.user_id
    and j.dance_class_id = ${e}.dance_class_id and j.term_id = ${e}.term_id)`;

/**
 * `moved` says when each class last changed its day or hour, by id: a manager
 * may move one to when some of its students have another, and sort it out
 * later. Only who joins either class after that must have both free. A class
 * that changes its hour from a date to come is left out until it has.
 * `joined` says when they joined, by enrolment, where the table no longer does:
 * a manager deleted the one they had before a change of role.
 */
export const attendance = (now, today, moved, joined) => ({
  // Who was there before the dance was edited is let off: it may have been said to have roles, or none, since.
  'A coming enrolment has no role, or one its dance does not use': `select e.id, e.role, d.partnered from ${E} e
    join dance_classes c on c.id = e.dance_class_id join disciplines d on d.id = c.discipline_id
    where e.last_day >= ${today} and d.partnered = (e.role is null) and (d.updated_at = d.created_at or e.created_at > d.updated_at)`,

  'A student is in two classes at the same hour': `select a.user_id, a.id, b.id other_id, a.dance_class_id,
    b.dance_class_id other_class_id from ${E} a join ${E} b on a.id < b.id and a.user_id = b.user_id
    and a.term_id = b.term_id and a.dance_class_id <> b.dance_class_id
    and a.first_day <= b.last_day and b.first_day <= a.last_day
    join dance_classes c on c.id = a.dance_class_id and c.active = 1
    join dance_classes d on d.id = b.dance_class_id and d.active = 1 where c.weekday = d.weekday
    and time(c.starts_at) < addtime(d.starts_at, sec_to_time(d.duration_minutes * 60))
    and time(d.starts_at) < addtime(c.starts_at, sec_to_time(c.duration_minutes * 60))
    and least(a.last_day, b.last_day) > ${today} + interval 7 day
    and not exists (select 1 from class_schedule_changes w where w.dance_class_id in (c.id, d.id))
    and greatest(${at(joined, 'a.id', JOINED('a'))}, ${at(joined, 'b.id', JOINED('b'))}) > greatest(${movedAt(moved, 'c.id')}, ${movedAt(moved, 'd.id')})`,

  'Someone has a spot in their own class': `select k.id, k.user_id, s.id session_id, e.id enrolment_id
    from ${SPOTS} join ${E} e on e.user_id = k.user_id and ${IN_CLASS} where ${OPEN} > ${now}`,

  'Someone on a pause has a spot': `select k.id, k.user_id, s.date, p.id pause_id from ${SPOTS}
    join student_pauses p on p.user_id = k.user_id and s.date between p.starts_on and coalesce(p.ends_on, '9999-01-01')
    where ${OPEN} > ${now}`,

  'A deactivated student has a spot': `select k.id, k.user_id, s.date from ${SPOTS}
    join users u on u.id = k.user_id where ${OPEN} > ${now} and u.active = 0`,

  'Someone has two spots at the same hour': `select k.user_id, s.id session_id, o.id other_session_id,
    s.own_starts_at, o.own_starts_at other_own_starts_at from ${SPOTS}
    join spot_claims j on j.user_id = k.user_id and j.id > k.id and j.released_at is null
    join class_sessions o on o.id = j.class_session_id where ${OPEN} > ${now}
    and s.status = 'scheduled' and o.status = 'scheduled' and s.starts_at < o.ends_at and o.starts_at < s.ends_at`,

  'Someone has a spot at the hour of their own class': `select k.user_id, s.id session_id, o.id own_session_id,
    s.own_starts_at, o.own_starts_at class_own_starts_at from ${SPOTS} join ${E} e on e.user_id = k.user_id
    join class_sessions o on o.id <> s.id and o.dance_class_id = e.dance_class_id and o.term_id = e.term_id
    and o.date between e.first_day and e.last_day where ${OPEN} > ${now}
    and s.status = 'scheduled' and o.status = 'scheduled' and s.starts_at < o.ends_at and o.starts_at < s.ends_at
    and not exists (select 1 from absences a where a.user_id = k.user_id and a.class_session_id = o.id)`,

  // Only the names this run writes: deleted ones all become the same.
  'A visitor is twice on one date': `select a.id, b.id other_id, a.class_session_id, a.name from session_visitors a
    join session_visitors b on a.id < b.id and a.class_session_id = b.class_session_id and a.name = b.name
    where a.name like 'Visitor%'`,

  'A student has two pauses at once': `select a.id, b.id other_id, a.user_id from student_pauses a join student_pauses b
    on a.id < b.id and a.user_id = b.user_id and a.starts_on <= coalesce(b.ends_on, '9999-01-01')
    and b.starts_on <= coalesce(a.ends_on, '9999-01-01')`,
});
