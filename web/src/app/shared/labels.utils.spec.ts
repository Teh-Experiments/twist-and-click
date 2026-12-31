import { classSummary } from '../../testing/fixtures';
import {
  changeTexts,
  classLabel,
  className,
  classTitle,
  classesWithRole,
  countKey,
  dateTitle,
  weeklyStart,
  weeklyTime,
  withoutRole,
} from './labels.utils';

it('counts who has no role as what the total has over the rest', () => {
  expect(withoutRole({ leader: 3, follower: 2, both: 1, total: 8 })).toBe(2);
  expect(withoutRole({ leader: 3, follower: 2, both: 1, total: 6 })).toBe(0);
});

it('says which date of which class it is', () => {
  const s = { date: '2027-03-02', class: classSummary() };
  expect(dateTitle(s, 'en')).toBe(`${classTitle(s.class)} · Tuesday, March 2`);
});

describe('countKey', () => {
  it('picks the singular for one and the plural otherwise', () => {
    expect(countKey('x.days', 1)).toBe('x.days.one');
    expect(countKey('x.days', 0)).toBe('x.days.other');
    expect(countKey('x.days', 3)).toBe('x.days.other');
  });

  it('says zero as one in French', () => {
    const { lang } = document.documentElement;
    document.documentElement.lang = 'fr';
    expect(countKey('x.days', 0)).toBe('x.days.one');
    expect(countKey('x.days', 2)).toBe('x.days.other');
    document.documentElement.lang = lang;
  });
});

describe('weekly times', () => {
  const change = {
    from_date: '2027-02-04',
    weekday: 4,
    starts_at: '20:30',
    duration_minutes: 60,
    room: { id: 5, name: 'Small' },
  };

  it('says when a class is', () => expect(weeklyTime(change, 'en')).toBe('Thursday 20:30–21:30'));
  it('lists classes with when they are and the role', () => {
    const c = { discipline: { name: 'Lindy' }, level: { name: 'Beginners' }, ...change };
    const t = (key: string) => key;
    expect(
      classesWithRole(
        [
          { class: c, role: 'leader' },
          { class: c, role: null },
        ],
        'en',
        t,
      ),
    ).toEqual([
      'Lindy Beginners, Thursday 20:30–21:30 (roles.leader)',
      'Lindy Beginners, Thursday 20:30–21:30',
    ]);
  });
  it('puts a change to come in words', () => {
    expect(changeTexts(change, 'en')).toEqual({
      date: 'February 4',
      times: 'Thursday 20:30–21:30, Small',
    });
    expect(changeTexts(null, 'en')).toBeNull();
  });

  it('names a class as a title, in a sentence and in a list', () => {
    const c = classSummary();
    expect(classTitle(c)).toBe('Lindy Hop · Beginners');
    expect(className(c)).toBe('Lindy Hop Beginners');
    expect(weeklyStart(c, 'en')).toBe('Tue 19:00');
    expect(classLabel(c, 'en')).toBe('Tue 19:00 · Lindy Hop Beginners');
  });
});
