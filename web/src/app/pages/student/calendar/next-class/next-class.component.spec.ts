import { TestBed } from '@angular/core/testing';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { inHours, studentSession } from '../../../../../testing/fixtures';
import { clickButton, provideTestApp, textOf } from '../../../../../testing/providers';
import { NextClassComponent } from './next-class.component';

describe('NextClassComponent', () => {
  function render(
    over: Parameters<typeof studentSession>[0] = {},
    absenceMax: number | null = null,
  ) {
    TestBed.configureTestingModule({
      imports: [NextClassComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(NextClassComponent);
    fixture.componentRef.setInput('session', studentSession(over));
    fixture.componentRef.setInput('timezone', 'Europe/Madrid');
    fixture.componentRef.setInput('absenceMax', absenceMax);
    fixture.detectChanges();
    const host = fixture.componentInstance;
    const events: string[] = [];
    host.report.subscribe(() => events.push('report'));
    host.withdraw.subscribe(() => events.push('withdraw'));
    host.release.subscribe(() => events.push('release'));
    return { fixture, el: fixture.nativeElement as HTMLElement, events };
  }

  it('says when with the date disc and "in …", without repeating the long date', () => {
    const { el } = render({ date: '2026-12-23', start: '20:00', end: '21:15' });
    const text = textOf(el);
    expect(text).toContain('20:00');
    expect(text).toContain('23');
    expect(text).toContain('student.until');
    expect(text).not.toMatch(/23 de diciembre|December 23|23 December/i);
  });

  it('asks before the deadline with "I can\'t go"', () => {
    const { el, events } = render({ can_report: true, deadline: inHours(20) });
    clickButton(el, 'absences.cantAttend');
    expect(events).toEqual(['report']);
    expect(el.querySelector('.text-peach-strong')).not.toBeNull();
  });

  it('lets the student withdraw a notice or give back a spot', () => {
    const notice = render({
      can_report: false,
      can_withdraw: true,
      absence: { id: 1, late: false, noticed_at: inHours(-1) } as never,
    });
    clickButton(notice.el, 'absences.withdraw');
    expect(notice.events).toEqual(['withdraw']);
    TestBed.resetTestingModule();
    const spot = render({ my_spot: { id: 3, role: 'follower' } as never, my_role: null });
    expect(textOf(spot.el)).toContain('spots.inCalendar');
    clickButton(spot.el, 'spots.release');
    expect(spot.events).toEqual(['release']);
  });

  it('says why a notice cannot be withdrawn', () => {
    const { el } = render({
      can_report: false,
      absence: { id: 1, late: true, noticed_at: inHours(-1), kept_because: 'deadline' },
    });
    expect(textOf(el)).toContain('absences.kept.deadline');
  });

  it('says when the absence limit is reached', () => {
    const { el } = render({ can_report: false, limit_reached: true }, 3);
    expect(textOf(el)).toContain('absences.limitReached');
  });

  it('names the partner, and says the student is still expected when they are not coming', () => {
    const coming = render({ partner: { name: 'Ana', coming: true } });
    expect(textOf(coming.el)).toContain('partners.with');
    expect(textOf(coming.el)).not.toContain('partners.stillExpected');
    TestBed.resetTestingModule();
    const away = render({ partner: { name: 'Ana', coming: false } });
    expect(textOf(away.el)).toContain('partners.notComing');
    expect(textOf(away.el)).toContain('partners.stillExpected');
  });

  it('counts the days of the calendar, not each 24 hours', () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const morning = Date.parse('2027-01-04T07:30:00Z');
    const { el, fixture } = render({ date: '2027-01-06', starts_at: '2027-01-06T19:00:00Z' });
    TestBed.inject(SchoolClockService).now.set(morning);
    fixture.detectChanges();
    // 60 hours, which would round to 3 days.
    expect(textOf(el)).toContain('pasado mañana');
  });

  it('counts down while the page stays open', () => {
    const { el, fixture } = render({ starts_at: inHours(5) });
    const clock = TestBed.inject(SchoolClockService);
    const said = textOf(el);
    clock.now.set(clock.now() + 2 * 3600_000);
    fixture.detectChanges();
    expect(said).toMatch(/\b5\b/);
    expect(textOf(el)).toMatch(/\b3\b/);
  });

  it('says a class is going on, and leaves out what is too late to change', () => {
    const { el } = render({ starts_at: inHours(-0.5), can_report: true });
    expect(textOf(el)).toContain('student.inProgress');
    expect(textOf(el)).not.toContain('absences.cantAttend');
    TestBed.resetTestingModule();
    const limit = render({ starts_at: inHours(-0.5), can_report: false, limit_reached: true }, 3);
    expect(textOf(limit.el)).not.toContain('absences.limitReached');
    TestBed.resetTestingModule();
    const spot = render({ starts_at: inHours(-0.5), my_spot: { id: 3, role: 'leader' } as never });
    expect(textOf(spot.el)).not.toContain('spots.release');
  });
});
