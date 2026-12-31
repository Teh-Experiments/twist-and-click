import { eventDate, schoolEvent } from '../../../../../testing/events.fixtures';
import { holiday, studentSession } from '../../../../../testing/fixtures';
import { agendaDays, firstOfMonth, shiftMonth } from './agenda.utils';

describe('agenda utils', () => {
  it('moves a month forwards and back', () => {
    expect(firstOfMonth('2026-12-18')).toBe('2026-12-01');
    expect(shiftMonth('2026-12-01', 1)).toBe('2027-01-01');
    expect(shiftMonth('2026-12-01', -12)).toBe('2025-12-01');
  });

  it('keeps only days with a class, an event or a holiday, of those asked for', () => {
    const days = agendaDays(
      [
        studentSession({ date: '2026-12-22' }),
        studentSession({ id: 2, date: '2026-12-22' }),
        studentSession({ id: 3, date: '2026-12-28' }),
      ],
      [holiday({ starts_on: '2026-12-24', ends_on: '2026-12-25' })],
      [{ event: schoolEvent(), date: eventDate({ starts_on: '2026-12-26' }) }],
      '2026-12-21',
      '2026-12-27',
    );
    expect(days.map((d) => [d.date, d.sessions.length, d.events.length, d.holiday])).toEqual([
      ['2026-12-22', 2, 0, null],
      ['2026-12-24', 0, 0, 'Christmas'],
      ['2026-12-25', 0, 0, 'Christmas'],
      ['2026-12-26', 0, 1, null],
    ]);
  });
});
