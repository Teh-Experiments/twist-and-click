import { ActivityItem } from '../../../core/models/progress.model';
import { progress } from '../../../../testing/progress.fixtures';
import { autoColour } from '../../../shared/discipline-colour.utils';
import {
  MAX_SLICES,
  activityGrid,
  duration,
  legendStyles,
  percent,
  styleTint,
  weeklyBars,
} from './progress.utils';

describe('progress utils', () => {
  it('writes time danced in minutes or hours', () => {
    expect(duration(45, 'es')).toBe('45 min');
    expect(duration(60, 'es')).toBe('1 h');
    expect(duration(90, 'es')).toBe('1,5 h');
    expect(duration(1620, 'en')).toBe('27 h');
  });

  it('writes a share as a percentage, or a dash', () => {
    expect(percent(0.756)).toBe('76%');
    expect(percent(null)).toBe('–');
    expect(percent(undefined)).toBe('–');
  });

  it('gives a style its colour and a recovery none', () => {
    expect(styleTint({ id: 1 })).toBe(autoColour(1));
    expect(styleTint({ id: 1, colour: '#123456' })).toBe('#123456');
    expect(styleTint({ id: 0 })).toBe(null);
    expect(styleTint(null)).toBe(null);
  });

  it('lays the last weeks out day by day', () => {
    const grid = activityGrid(progress().activity, 'en');
    expect(grid.map((w) => w.week)).toEqual([
      '2026-12-28',
      '2027-01-04',
      '2027-01-11',
      '2027-01-18',
    ]);
    expect(grid.map((w) => w.month)).toEqual(['Dec', 'Jan', '', '']);
    const day = (date: string) => grid.flatMap((w) => w.days).find((d) => d.date === date)!;
    expect(day('2027-01-05')).toMatchObject({ state: 'danced', danced: 2, tint: autoColour(1) });
    // Two classes that day: one stripe each, in the order they started.
    expect(day('2027-01-05').slices).toEqual([
      { tint: autoColour(1), danced: true },
      { tint: autoColour(2), danced: true },
    ]);
    expect(day('2027-01-07').slices).toEqual([]);
    expect(day('2027-01-14')).toMatchObject({ state: 'missed', danced: 0, tint: autoColour(1) });
    expect(day('2027-01-01')).toMatchObject({ state: 'holiday', holiday: 'New year' });
    expect(day('2027-01-08')).toMatchObject({ state: 'danced', tint: null });
    expect(day('2027-01-02')).toMatchObject({ state: 'empty', today: false, future: false });
    expect(day('2027-01-18').today).toBe(true);
    expect(day('2027-01-19').future).toBe(true);
  });

  it('stacks each week by dance style against the busiest week', () => {
    const bars = weeklyBars(progress().weeks, 'en');
    expect(bars.map((b) => b.height)).toEqual([0, 100, 25, 0]);
    expect(bars[1]).toMatchObject({ label: 'Jan 4', danced: 4 });
    expect(bars[1].pieces).toEqual([
      { id: 0, name: null, tint: null, danced: 1, share: 25 },
      { id: 1, name: null, tint: autoColour(1), danced: 2, share: 50 },
      { id: 2, name: null, tint: autoColour(2), danced: 1, share: 25 },
    ]);
    // With the student's styles, each piece has its name; a recovery has none.
    const named = weeklyBars(progress().weeks, 'en', progress().styles);
    expect(named[1].pieces.map((p) => p.name)).toEqual([null, 'Lindy hop', 'Balboa']);
    expect(weeklyBars([], 'en')).toEqual([]);
  });

  it('colours a day by a class danced before a recovery used on it', () => {
    const activity = progress().activity;
    const day = activity.days.find((d) => d.date === '2027-01-08')!;
    const grid = activityGrid(
      {
        ...activity,
        days: [
          day,
          {
            ...day,
            kind: 'class',
            discipline: { id: 2, name: 'Balboa', colour: null },
            level: 'Beginners',
            start: '19:00',
          },
        ],
      },
      'en',
    );
    const drawn = grid.flatMap((w) => w.days).find((d) => d.date === '2027-01-08')!;
    expect(drawn).toMatchObject({ state: 'danced', danced: 2, tint: autoColour(2) });
    // The recovery has no time: its stripe comes last, in the school's colour.
    expect(drawn.slices).toEqual([
      { tint: autoColour(2), danced: true },
      { tint: null, danced: true },
    ]);
  });

  it('splits a busy day into stripes, a missed class as one too, up to four', () => {
    const activity = progress().activity;
    const at = (start: string, over: Partial<ActivityItem> = {}): ActivityItem => ({
      ...activity.days[0],
      start,
      ...over,
    });
    const drawn = (days: ActivityItem[]) =>
      activityGrid({ ...activity, days }, 'en')
        .flatMap((w) => w.days)
        .find((d) => d.date === '2027-01-05')!;
    const busy = drawn([
      at('21:00', { outcome: 'no_show' }),
      at('18:00', { discipline: { id: 2, name: 'Balboa', colour: null } }),
      at('19:00'),
    ]);
    expect(busy).toMatchObject({ state: 'danced', danced: 2 });
    expect(busy.slices).toEqual([
      { tint: autoColour(2), danced: true },
      { tint: autoColour(1), danced: true },
      { tint: autoColour(1), danced: false },
    ]);
    const lots = drawn(['17:00', '18:00', '19:00', '20:00', '21:00'].map((t) => at(t)));
    expect(lots.items.length).toBe(5);
    expect(lots.slices.length).toBe(MAX_SLICES);
  });

  it('lists the styles drawn in the last weeks, and the recoveries last', () => {
    expect(legendStyles(progress())).toEqual([
      { id: 1, name: 'Lindy hop', tint: autoColour(1) },
      { id: 2, name: 'Balboa', tint: autoColour(2) },
      { id: 0, name: null, tint: null },
    ]);
    // A style of long ago that the last weeks do not show stays out.
    const old = progress({ styles: [...progress().styles, { id: 9, name: 'Shag', colour: null }] });
    expect(legendStyles(old).map((s) => s.id)).toEqual([1, 2, 0]);
    const none = progress({ weeks: [], activity: { ...progress().activity, days: [] } });
    expect(legendStyles(none)).toEqual([]);
  });
});
