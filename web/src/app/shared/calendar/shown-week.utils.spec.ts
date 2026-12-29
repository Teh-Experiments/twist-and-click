import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { provideTestApp } from '../../../testing/providers';
import { LanguageService } from '../../core/language.service';
import { SchoolClockService } from '../../core/school-clock.service';
import { shownWeek } from './shown-week.utils';

describe('shownWeek', () => {
  function setup(day?: string) {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const route = TestBed.inject(ActivatedRoute);
    if (day) vi.spyOn(route.snapshot.queryParamMap, 'get').mockReturnValue(day);
    TestBed.inject(SchoolClockService).now.set(Date.parse('2026-12-23T10:00:00Z'));
    TestBed.inject(LanguageService).current.set('en');
    return TestBed.runInInjectionContext(() => shownWeek());
  }

  it('starts on this week, from Monday to Sunday, with today open', () => {
    const week = setup();
    expect([week.start(), week.end(), week.selected()]).toEqual([
      '2026-12-21',
      '2026-12-27',
      '2026-12-23',
    ]);
    expect(week.label()).toBe('Dec 21, 2026 – Dec 27, 2026');
  });

  it('keeps the weekday when moving, and goes to a day or back to today', () => {
    const week = setup();
    week.move(7);
    expect([week.start(), week.selected()]).toEqual(['2026-12-28', '2026-12-30']);
    week.goTo('2027-02-03');
    expect([week.start(), week.selected()]).toEqual(['2027-02-01', '2027-02-03']);
    week.goTo();
    expect([week.start(), week.selected()]).toEqual(['2026-12-21', '2026-12-23']);
  });

  it('keeps the day in the address, so coming back finds the same week', () => {
    const week = setup('2027-02-03');
    expect([week.start(), week.selected()]).toEqual(['2027-02-01', '2027-02-03']);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    TestBed.tick();
    expect(navigate).not.toHaveBeenCalled();
    week.move(7);
    TestBed.tick();
    week.goTo();
    TestBed.tick();
    expect(navigate.mock.calls.map((c) => c[1]!.queryParams)).toEqual([
      { day: '2027-02-10' },
      { day: null },
    ]);
  });

  it('starts today when the address has no real day', () => {
    for (const day of ['soon', '9999-12-31', '2027-02-31']) {
      expect(setup(day).selected()).toBe('2026-12-23');
      TestBed.resetTestingModule();
    }
  });
});
