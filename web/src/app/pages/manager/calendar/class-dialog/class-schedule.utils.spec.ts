import { danceClass } from '../../../../../testing/fixtures';
import { changesSchedule, openingDate, startsLater } from './class-schedule.utils';

describe('class schedule utils', () => {
  const today = '2027-01-11';
  const later = danceClass({ starts_on: '2027-02-01' });
  const same = { weekday: 2, starts_at: '19:00', room_id: 4, duration_minutes: 60 };

  it('knows a class that has not started', () => {
    expect(startsLater(undefined, today)).toBe(false);
    expect(startsLater(danceClass({ starts_on: null }), today)).toBe(false);
    expect(startsLater(danceClass({ starts_on: today }), today)).toBe(false);
    expect(startsLater(later, today)).toBe(true);
  });

  it('opens an edit today, or on the first day of a class to come', () => {
    expect(openingDate(danceClass(), today, '2027-03-01')).toBe(today);
    expect(openingDate(later, today)).toBe('2027-02-01');
  });

  it('opens a new class on the week shown, never in the past', () => {
    expect(openingDate(undefined, today, '2027-03-01')).toBe('2027-03-01');
    expect(openingDate(undefined, today, '2027-01-04')).toBe(today);
    expect(openingDate(undefined, today)).toBe(today);
  });

  it('tells a new time, length, day or room from other changes', () => {
    expect(changesSchedule(danceClass(), { ...same, from: '2027-03-01' }, today)).toBe(false);
    expect(changesSchedule(danceClass(), { ...same, weekday: 3, from: today }, today)).toBe(true);
    expect(changesSchedule(danceClass(), { ...same, room_id: null, from: today }, today)).toBe(
      true,
    );
    expect(changesSchedule(later, { ...same, from: '2027-02-01' }, today)).toBe(false);
    expect(changesSchedule(later, { ...same, from: '2027-02-08' }, today)).toBe(true);
  });
});
