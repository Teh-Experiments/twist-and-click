import {
  daysBetween,
  addDays,
  addMinutes,
  formatInstant,
  isLater,
  isoDateIn,
  monthRange,
  namesMonths,
  relativeDay,
  relativeFrom,
  startOfWeek,
  toIsoDate,
  weekdayNames,
} from './dates.utils';

describe('date helpers', () => {
  it('finds the Monday of a week', () => {
    expect(startOfWeek('2027-01-07')).toBe('2027-01-04'); // Thursday
    expect(startOfWeek('2027-01-10')).toBe('2027-01-04'); // Sunday
    expect(startOfWeek('2027-01-04')).toBe('2027-01-04'); // Monday
  });

  it('adds days across months and daylight saving changes', () => {
    expect(addDays('2027-01-30', 3)).toBe('2027-02-02');
    expect(addDays('2027-03-27', 2)).toBe('2027-03-29');
  });

  it('adds minutes to a time', () => {
    expect(addMinutes('19:30', 75)).toBe('20:45');
    expect(addMinutes('23:00', 45)).toBe('23:45');
  });

  it('names weekdays from Monday', () => {
    expect(weekdayNames('en')[0]).toBe('Monday');
    expect(weekdayNames('es')[6]).toBe('Domingo');
  });
});

describe('instants', () => {
  it('formats a UTC instant in the school time zone', () => {
    expect(
      formatInstant('2027-01-05T14:00:00Z', 'en', 'Europe/Madrid', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    ).toBe('15:00');
    expect(formatInstant('2027-01-05T19:00:00Z', 'en', 'Europe/Madrid')).toBe('Tue, Jan 5, 20:00');
    expect(formatInstant('2027-01-04T23:05:00Z', 'en', 'Europe/Madrid')).toBe('Tue, Jan 5, 00:05');
  });

  it('counts days between plain dates, across a clock change', () => {
    expect(daysBetween('2026-10-20', '2026-10-30')).toBe(10);
    expect(daysBetween('2026-10-30', '2026-10-20')).toBe(-10);
  });

  it('says how far a date is in days of the calendar', () => {
    expect(relativeDay('2027-01-05', 'en', '2027-01-04')).toBe('tomorrow');
    expect(relativeDay('2027-01-06', 'en', '2027-01-04')).toBe('in 2 days');
    expect(relativeDay('2027-01-06', 'es', '2027-01-04')).toBe('pasado mañana');
  });

  it('describes the time left in the largest sensible unit', () => {
    const now = Date.parse('2027-01-05T10:00:00Z');
    expect(relativeFrom('2027-01-05T14:00:00Z', 'en', now)).toBe('in 4 hours');
    expect(relativeFrom('2027-01-05T10:30:00Z', 'en', now)).toBe('in 30 minutes');
    expect(relativeFrom('2027-01-08T10:00:00Z', 'en', now)).toBe('in 3 days');
  });

  it('gives the date of an instant in a time zone, or the device one for an unknown zone', () => {
    const ms = Date.parse('2026-12-31T23:30:00Z');
    expect(isoDateIn(ms, 'Europe/Madrid')).toBe('2027-01-01');
    expect(isoDateIn(ms, 'America/New_York')).toBe('2026-12-31');
    expect(isoDateIn(ms, 'Nowhere/Else')).toBe(toIsoDate(new Date(ms)));
  });

  it('writes from which month to which', () => {
    expect(monthRange('2026-01-12', '2026-01-26', 'en')).toBe('Jan 2026');
    expect(monthRange('2026-01-12', '2026-06-29', 'en')).toBe('Jan – Jun 2026');
    expect(monthRange('2025-10-06', '2026-03-30', 'en')).toBe('Oct 2025 – Mar 2026');
  });

  it('knows when a term is named after its months, in any of the languages', () => {
    const named = (name: string, from = '2026-10-05', to = '2026-12-21') =>
      namesMonths(name, from, to, ['en', 'es', 'fr']);
    expect(named('Octubre–diciembre 2026')).toBe(true);
    expect(named('Oct-Dec 2026')).toBe(true);
    expect(named('Février 2027', '2027-02-01', '2027-02-28')).toBe(true);
    // Not when something of it is missing, or they were only there for a part.
    expect(named('Octubre–diciembre')).toBe(false);
    expect(named('Autumn 2026')).toBe(false);
    expect(named('Octubre–diciembre 2026', '2026-11-02')).toBe(false);
  });

  it('compares moments, whichever way each is written', () => {
    expect(isLater('2026-12-18T10:00:01Z', '2026-12-18T10:00:00+00:00')).toBe(true);
    expect(isLater('2026-12-18T10:00:00.000000Z', '2026-12-18T10:00:00+00:00')).toBe(false);
  });
});
