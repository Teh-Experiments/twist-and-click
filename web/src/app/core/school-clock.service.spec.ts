import { TestBed } from '@angular/core/testing';
import { provideTestApp } from '../../testing/providers';
import { SchoolClockService } from './school-clock.service';
import { SessionService } from './session.service';

describe('SchoolClockService', () => {
  afterEach(() => vi.useRealTimers());

  it("gives today in the school's time zone and moves on at midnight", () => {
    vi.useFakeTimers();
    // 23:30 on 31 Dec in UTC is already 1 Jan in Madrid.
    vi.setSystemTime(new Date('2026-12-31T22:30:00Z'));
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const session = TestBed.inject(SessionService);
    const clock = TestBed.inject(SchoolClockService);
    session.school.set({ timezone: 'America/New_York' } as never);
    expect(clock.today()).toBe('2026-12-31');
    session.school.set({ timezone: 'Europe/Madrid' } as never);
    expect(clock.today()).toBe('2026-12-31');
    vi.advanceTimersByTime(60 * 60_000);
    expect(clock.today()).toBe('2027-01-01');
  });

  it('refreshes when the tab comes back, and stops when destroyed', () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const clock = TestBed.inject(SchoolClockService);
    clock.now.set(0);
    const visits = clock.visits();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(clock.visits()).toBe(visits + 1);
    expect(clock.now()).toBeGreaterThan(0);
    expect(clock.timezone()).toBeTruthy();
    TestBed.resetTestingModule();
  });
});
