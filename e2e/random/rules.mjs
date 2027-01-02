// What must hold in a school whatever people do and in whatever order, as
// queries that find the rows that break it. `now` and `today` are the clock
// of the run (UTC, and the day at the school), and `zoned` when the school last
// changed its time zone, as SQL text.
import { ENROLMENTS as E, attendance } from './rules-attendance.mjs';

const COUPLES = `(select c.*, greatest(coalesce(c.starts_on, t.starts_on), t.starts_on) first_day,
  least(coalesce(c.ends_on, t.ends_on), t.ends_on) last_day
  from class_couples c join terms t on t.id = c.term_id)`;
const SAME_CLASS = 'a.dance_class_id = b.dance_class_id and a.term_id = b.term_id';
const DAYS_MEET = 'a.first_day <= b.last_day and b.first_day <= a.last_day';
const HOURS_MEET = 'a.starts_at < b.ends_at and b.starts_at < a.ends_at';

/** @returns {Record<string, string>} what went wrong, and the query that finds it */
export const rules = (now, today, moved, zoned, joined) => ({
  ...attendance(now, today, moved, joined),

  'A student is in the same class twice': `select a.id, b.id other_id, a.user_id, a.dance_class_id,
    a.term_id, a.first_day, a.last_day, b.first_day other_first_day, b.last_day other_last_day
    from ${E} a join ${E} b on a.id < b.id and a.user_id = b.user_id and ${SAME_CLASS} and ${DAYS_MEET}`,

  // A manager may shorten a term past a class already held: an enrolment left all outside stays, as history.
  'An enrolment ends before it starts, or is outside its term': `select id, starts_on, ends_on, term_from, term_to
    from ${E} e where starts_on > ends_on or ((first_day > last_day or starts_on < term_from or ends_on > term_to)
    and not (coalesce(starts_on > term_to, 0) + coalesce(ends_on < term_from, 0) > 0 and exists (select 1
    from class_sessions s where s.dance_class_id = e.dance_class_id and s.term_id = e.term_id and s.starts_at <= ${now}
    and s.date between coalesce(e.starts_on, s.date) and coalesce(e.ends_on, s.date))))`,

  'A deactivated student is still in a class': `select e.id, e.user_id, e.last_day
    from ${E} e join users u on u.id = e.user_id where u.active = 0 and e.last_day > ${today}`,

  'A couple ends before it starts': `select id, first_day, last_day from ${COUPLES} c where first_day > last_day`,

  'Someone has two partners in a class': `select a.id, b.id other_id, a.dance_class_id, a.term_id
    from ${COUPLES} a join ${COUPLES} b on a.id < b.id and ${SAME_CLASS} and ${DAYS_MEET}
    and (a.first_user_id in (b.first_user_id, b.second_user_id) or a.second_user_id in (b.first_user_id, b.second_user_id))`,

  'Half of a couple is not in the class': `select c.id, c.dance_class_id, c.term_id, u.id user_id, c.first_day, c.last_day
    from ${COUPLES} c join users u on u.id in (c.first_user_id, c.second_user_id)
    where ${['first_day', 'last_day']
      .map(
        (
          day,
        ) => `not exists (select 1 from ${E} e where e.user_id = u.id and e.dance_class_id = c.dance_class_id
          and e.term_id = c.term_id and c.${day} between e.first_day and e.last_day)`,
      )
      .join(' or ')}`,

  'A couple dances the same role': `select c.id, c.dance_class_id, a.role, a.id enrolment_id, b.id other_enrolment_id
    from ${COUPLES} c
    join ${E} a on a.user_id = c.first_user_id and a.dance_class_id = c.dance_class_id and a.term_id = c.term_id
    join ${E} b on b.user_id = c.second_user_id and b.dance_class_id = c.dance_class_id and b.term_id = c.term_id
    where a.role = b.role and a.role <> 'both' and greatest(a.first_day, b.first_day, c.first_day,
    ${today} + interval 1 day) <= least(a.last_day, b.last_day, c.last_day)`,

  'A partner request is open twice': `select user_id, dance_class_id, term_id, count(*) times from partner_requests
    where status in ('pending', 'accepted') group by 1, 2, 3 having times > 1`,

  'Two terms share days': `select a.id, b.id other_id from terms a join terms b
    on a.id < b.id and a.starts_on <= b.ends_on and b.starts_on <= a.ends_on`,

  'A coming date is outside its term': `select s.id, s.date, t.starts_on, t.ends_on from class_sessions s
    join terms t on t.id = s.term_id where s.starts_at > ${now} and s.date not between t.starts_on and t.ends_on`,

  'A coming date is on another weekday than its class': `select s.id, s.date, c.weekday, x.weekday new_weekday, x.from_date
    from class_sessions s join dance_classes c on c.id = s.dance_class_id
    left join class_schedule_changes x on x.dance_class_id = c.id where s.starts_at > ${now}
    and weekday(s.date) + 1 <> if(x.id is not null and s.date >= x.from_date, x.weekday, c.weekday)`,

  'A class has no dates ahead': `select c.id, t.id term_id, count(s.id) dates from dance_classes c
    join terms t on datediff(t.ends_on, greatest(t.starts_on, ${today})) > 14
    left join class_sessions s on s.dance_class_id = c.id and s.term_id = t.id and s.starts_at > ${now}
    where c.active = 1 and (c.starts_on is null or c.starts_on < ${today}) group by 1, 2 having dates < 2`,

  'A closed class has dates ahead': `select s.id, s.date, s.dance_class_id from class_sessions s
    join dance_classes c on c.id = s.dance_class_id where c.active = 0 and s.starts_at > ${now}`,

  'A coming date and the holidays disagree': `select s.id, s.date, s.status, s.cancel_reason from class_sessions s
    left join holidays h on s.date between h.starts_on and h.ends_on where s.starts_at > ${now}
    and ((s.cancel_reason = 'holiday' and h.id is null) or (s.status = 'scheduled' and h.id is not null))`,

  // Another time zone moves the coming classes only: one already under way keeps its hour.
  'Two classes share a room': `select a.id, b.id other_id, a.date, coalesce(a.room_id, c.room_id) room_id,
    a.dance_class_id, b.dance_class_id other_class_id, a.own_starts_at, b.own_starts_at other_own_starts_at
    from class_sessions a join class_sessions b on a.id < b.id and a.date = b.date and ${HOURS_MEET}
    join dance_classes c on c.id = a.dance_class_id join dance_classes d on d.id = b.dance_class_id
    where a.starts_at > ${now} and b.starts_at > ${zoned} and a.status = 'scheduled' and b.status = 'scheduled'
    and coalesce(a.room_id, c.room_id) = coalesce(b.room_id, d.room_id)`,

  'An open spot was offered twice': `select user_id, subject, count(*) times from outbox_messages
    where kind = 'open_spot' group by 1, 2 having times > 1`,
});
