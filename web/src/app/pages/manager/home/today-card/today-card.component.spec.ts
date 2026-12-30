import { TestBed } from '@angular/core/testing';
import { counts, dashboardSession, inHours } from '../../../../../testing/fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { TodayCardComponent } from './today-card.component';

describe('TodayCardComponent', () => {
  function render(session = dashboardSession()) {
    TestBed.configureTestingModule({
      imports: [TodayCardComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(TodayCardComponent);
    fixture.componentRef.setInput('session', session);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('links to the date and shows who is coming and the quiet line', () => {
    const el = render(dashboardSession({ id: 7 }));
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/manager/sessions/7');
    expect(textOf(el)).toContain('dashboard.coming');
    expect(textOf(el)).toContain('dashboard.noAbsences · dashboard.deadlineOpen');
  });

  it('counts absences and late ones, and says when the deadline has passed', () => {
    const one = dashboardSession({
      deadline: inHours(-1),
      counts: counts({ absent: { leader: 1, follower: 0, both: 0, total: 1, late: 0 } }),
    });
    expect(textOf(render(one))).toContain('dashboard.absences.one · dashboard.deadlineClosed');
    TestBed.resetTestingModule();
    const many = dashboardSession({
      counts: counts({ absent: { leader: 1, follower: 2, both: 0, total: 3, late: 1 } }),
    });
    expect(textOf(render(many))).toContain(
      'dashboard.absences.other · dashboard.lateCount · dashboard.deadlineOpen',
    );
  });

  it('counts whoever took an open spot as coming, never as more than the class', () => {
    const card = (enrolled: number, coming: number, spots: number) => {
      TestBed.resetTestingModule();
      const el = render(
        dashboardSession({
          counts: counts({
            enrolled: { ...counts().enrolled, total: enrolled },
            coming: { ...counts().coming, total: coming },
            claimed: { leader: spots, follower: 0, total: spots },
          }),
        }),
      );
      const meter = el.querySelector('[role="meter"]')!;
      return [
        textOf(el.querySelector<HTMLElement>('[data-testid="coming"]')!).trim(),
        meter.getAttribute('aria-valuenow'),
        meter.getAttribute('aria-valuemax'),
      ];
    };
    expect(card(12, 12, 1)).toEqual(['dashboard.comingWithSpots.other', '12', '12']);
    expect(card(13, 16, 3)).toEqual(['dashboard.comingBeyondSpots.other', '16', '16']);
  });

  it('shows an open spot and leaves out the figures of a cancelled date', () => {
    const open = render(
      dashboardSession({
        open_spots: { role: 'follower', count: 1 },
        counts: counts({ missing: { role: 'follower', count: 1 } }),
      }),
    );
    expect(textOf(open)).toContain('spots.openNow');
    TestBed.resetTestingModule();
    const cancelled = render(dashboardSession({ status: 'cancelled', cancel_reason: 'manual' }));
    expect(textOf(cancelled)).not.toContain('dashboard.noAbsences');
  });

  it('says how many came once it is over, and nothing about roles or spots to fill', () => {
    const el = render(
      dashboardSession({
        ends_at: inHours(-1),
        open_spots: { role: 'follower', count: 1 },
        counts: counts({ missing: { role: 'follower', count: 1 }, visitors: 1 }),
      }),
    );
    const text = textOf(el);
    expect(text).toContain('dashboard.finished');
    // The visitor apart, as before the class.
    expect(text).toContain('teacher.cameWithVisitors');
    for (const gone of ['dashboard.missing', 'spots.openNow', 'dashboard.coming'])
      expect(text).not.toContain(gone);
    TestBed.resetTestingModule();
    const cancelled = render(dashboardSession({ status: 'cancelled', ends_at: inHours(-1) }));
    expect(textOf(cancelled)).toContain('calendar.cancelled');
    expect(textOf(cancelled)).not.toContain('dashboard.finished');
  });
});
