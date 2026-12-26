import { absence, classSummary, enrolment, session } from '../../../../../testing/fixtures';
import { classesByTerm, splitHistory } from './student-detail.utils';

describe('student detail utils', () => {
  const summer = { id: 6, name: 'Summer', starts_on: '2026-06-01', ends_on: '2026-08-31' };
  const winter = { id: 8, name: 'Winter', starts_on: '2027-01-01', ends_on: '2027-03-31' };
  const enrolments = [
    enrolment({ id: 1, term_id: 8, term: winter }),
    enrolment({ id: 2, class: classSummary({ weekday: 4 }) }),
    enrolment({ id: 3, class: classSummary({ weekday: 1, starts_at: '20:00' }) }),
    enrolment({ id: 4, class: classSummary({ weekday: 1, starts_at: '18:00' }) }),
    enrolment({ id: 5, term_id: 6, term: summer }),
  ];
  const today = '2026-12-21';

  it('groups classes by term, the earliest first, each in weekly order', () => {
    const terms = classesByTerm(enrolments, today);
    expect(terms.map((t) => [t.name, t.past, t.upcoming])).toEqual([
      ['Summer', true, false],
      ['Autumn', false, false],
      ['Winter', false, true],
    ]);
    expect(terms[1].items.map((e) => e.id)).toEqual([4, 3, 2]);
    expect(classesByTerm([], today)).toEqual([]);
  });

  it('keeps the term of today until its last day', () => {
    expect(classesByTerm(enrolments, '2026-12-31')[1].past).toBe(false);
    expect(classesByTerm(enrolments, '2027-01-01')[1].past).toBe(true);
  });

  it('splits now from before, each earlier term with its own notices', () => {
    const inSummer = (id: number, late: boolean) =>
      absence({ id, late, session: session({ term_id: 6, date: '2026-07-07' }) });
    const notices = [
      absence({ id: 60 }),
      inSummer(61, true),
      inSummer(62, false),
      // Of a term they have no classes in any more: it stays with the ones of now.
      absence({ id: 63, session: session({ term_id: 3, date: '2026-02-03' }) }),
    ];
    const split = splitHistory(enrolments, notices, today);

    expect(split.now.map((t) => t.name)).toEqual(['Autumn', 'Winter']);
    expect(split.nowAbsences.map((a) => a.id)).toEqual([60, 63]);
    expect(split.past.map((t) => t.name)).toEqual(['Summer']);
    expect(split.past[0].absences.map((a) => a.id)).toEqual([61, 62]);
    expect(split.past[0].late).toBe(1);
  });

  it('lists the earlier terms from the latest back', () => {
    const spring = { id: 5, name: 'Spring', starts_on: '2026-03-01', ends_on: '2026-05-31' };
    const split = splitHistory(
      [...enrolments, enrolment({ id: 9, term_id: 5, term: spring })],
      [],
      today,
    );
    expect(split.past.map((t) => t.name)).toEqual(['Summer', 'Spring']);
    expect(split.past[0].absences).toEqual([]);
  });
});
