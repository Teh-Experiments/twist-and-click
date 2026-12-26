import { TestBed } from '@angular/core/testing';
import { calendarSession, classSummary, danceClass, term } from '../../../testing/fixtures';
import { CalendarService } from './calendar.service';

describe('CalendarService', () => {
  const service = () => TestBed.inject(CalendarService);

  it('lays out the seven days of the week with their sessions', () => {
    const days = service().week(
      '2026-12-21',
      [
        calendarSession({ date: '2026-12-22' }),
        calendarSession({
          id: 2,
          date: '2026-12-25',
          status: 'cancelled',
          holiday: { id: 1, name: 'Christmas' },
        }),
      ],
      'en',
    );
    expect(days.length).toBe(7);
    expect(days[0]).toMatchObject({
      date: '2026-12-21',
      weekday: 1,
      weekdayLabel: 'Mon',
      day: '21',
      sessions: [],
    });
    expect(days[1].sessions.length).toBe(1);
    expect(days[4].holiday).toBe('Christmas');
    expect(days[1].holiday).toBeNull();
  });

  it('stands classes in with the times they will have that day', () => {
    const schedule_change = {
      from_date: '2027-01-04',
      weekday: 4,
      starts_at: '20:30',
      duration_minutes: 90,
      room: { id: 5, name: 'Small' },
    };
    const plan = {
      terms: [],
      room: null,
      classes: [
        danceClass({ id: 1, weekday: 2, schedule_change }),
        danceClass({ id: 2, weekday: 2, starts_on: '2027-01-05' }),
      ],
    };
    const ids = (monday: string) =>
      service()
        .week(monday, [], 'en', plan)
        .map((d) => d.planned.map((c) => c.id));
    expect(ids('2026-12-28')).toEqual([[], [1], [], [], [], [], []]);
    expect(ids('2027-01-04')).toEqual([[], [2], [], [1], [], [], []]);
    const moved = service().week('2027-01-04', [], 'en', plan)[3].planned[0];
    expect(moved).toMatchObject({ starts_at: '20:30', room_id: 5, room: { name: 'Small' } });
  });

  it('keeps one room, and stands the weekly classes in on days no term covers', () => {
    const autumn = term({ starts_on: '2026-09-01', ends_on: '2026-12-23' });
    const days = service().week(
      '2026-12-21',
      [
        calendarSession({ date: '2026-12-22' }),
        calendarSession({
          id: 2,
          date: '2026-12-22',
          class: classSummary({ room: { id: 5, name: 'Small' } }),
        }),
      ],
      'en',
      {
        terms: [autumn],
        room: 4,
        classes: [
          danceClass({ id: 1, weekday: 4, starts_at: '20:00' }),
          danceClass({ id: 2, weekday: 4, starts_at: '18:00' }),
          danceClass({ id: 3, weekday: 4, room_id: 5 }),
          danceClass({ id: 4, weekday: 4, active: false }),
          danceClass({ id: 5, weekday: 2 }),
        ],
      },
    );
    expect(days[1].sessions.map((s) => s.id)).toEqual([100]);
    expect(days[1]).toMatchObject({ inTerm: true, planned: [] });
    expect(days[3].inTerm).toBe(false);
    expect(days[3].planned.map((c) => c.id)).toEqual([2, 1]);
  });

  it('drops the dot of abbreviated weekdays', () => {
    expect(service().week('2026-12-21', [], 'es')[0].weekdayLabel).not.toContain('.');
  });
});
