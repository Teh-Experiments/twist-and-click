import {
  MANAGER_NAV,
  MANAGER_TABS,
  STUDENT_NAV,
  STUDENT_TABS,
  sectionFor,
} from './navigation.config';

describe('sectionFor', () => {
  const manager = [...MANAGER_NAV.flatMap((g) => g.items), ...MANAGER_TABS];

  it('finds the menu item of a page and of the pages under it', () => {
    expect(sectionFor('/manager', manager, null)).toBe('/manager');
    expect(sectionFor('/manager/students/4?tab=x', manager, null)).toBe('/manager/students');
    expect(sectionFor('/manager/stats#top', manager, '/manager')).toBe('/manager/stats');
  });

  it('keeps the previous section on a class page, or picks the calendar', () => {
    expect(sectionFor('/manager/sessions/9', manager, '/manager')).toBe('/manager');
    expect(sectionFor('/manager/sessions/9', manager, null)).toBe('/manager/calendar');
    expect(sectionFor('/manager/sessions/9', manager, '/student')).toBe('/manager/calendar');
  });

  it('selects nothing on pages outside the menu', () => {
    expect(sectionFor('/profile', manager, '/manager')).toBeNull();
    expect(sectionFor('/profile', STUDENT_TABS, null)).toBeNull();
    const student = STUDENT_NAV.flatMap((g) => g.items);
    expect(sectionFor('/student/events/3', student, null)).toBe('/student/events');
    expect(sectionFor('/student/classes/3?term=2', STUDENT_TABS, null)).toBe('/student/classes');
    expect(sectionFor('/managerial', manager, null)).toBeNull();
  });
});
