import { TestBed } from '@angular/core/testing';
import { SessionDetail } from '../../../../core/school.model';
import { counts, sessionDetail } from '../../../../../testing/fixtures';
import { clickButton, provideTestApp, textOf } from '../../../../../testing/providers';
import { SessionFiguresComponent } from './session-figures.component';

describe('SessionFiguresComponent', () => {
  function render(session: SessionDetail, spotsBlocked = false) {
    TestBed.configureTestingModule({
      imports: [SessionFiguresComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(SessionFiguresComponent);
    fixture.componentRef.setInput('session', session);
    fixture.componentRef.setInput('tint', 120);
    fixture.componentRef.setInput('spotsBlocked', spotsBlocked);
    fixture.componentRef.setInput('deadline', 'Monday 18:00');
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, component: fixture.componentInstance };
  }

  it('shows coming, the balance, open spots and the notice deadline', () => {
    const { el } = render(sessionDetail());
    const text = textOf(el);
    expect(text).toContain('session.comingFigure');
    expect(text).toContain('session.balanceFigure');
    expect(text).toContain('session.spotsFigure');
    expect(text).toContain('session.deadline');
  });

  /** A class with so many enrolled and coming, some of them through an open spot. */
  const figures = (enrolled: number, coming: number, spots: number) => {
    const { el } = render(
      sessionDetail({
        counts: counts({
          enrolled: { ...counts().enrolled, total: enrolled },
          coming: { ...counts().coming, total: coming },
          claimed: { leader: spots, follower: 0, total: spots },
        }),
      }),
    );
    const meter = el.querySelector('[role="meter"]')!;
    return {
      figure: textOf(el.querySelector<HTMLElement>('.display-num')!).trim(),
      meter: [meter.getAttribute('aria-valuenow'), meter.getAttribute('aria-valuemax')],
      text: textOf(el),
    };
  };

  it('counts whoever took an open spot as coming, and says so below', () => {
    const { figure, meter, text } = figures(12, 12, 1);
    expect(figure).toBe('12/12');
    expect(meter).toEqual(['12', '12']);
    expect(text).toContain('spots.claimedCount.one');
  });

  it('gives the total alone when open spots bring more than are enrolled', () => {
    const { figure, meter, text } = figures(13, 16, 3);
    expect(figure).toBe('16');
    expect(meter).toEqual(['16', '16']);
    expect(text).toContain('spots.claimedCount.other');
  });

  it('says nothing about open spots when nobody took one', () => {
    const { figure, text } = figures(12, 11, 0);
    expect(figure).toBe('11/12');
    expect(text).not.toContain('spots.claimedCount');
  });

  it('says who is visiting, and when that is more than the class takes', () => {
    const at = (limit: number | null) => {
      TestBed.resetTestingModule();
      return render(sessionDetail({ limit, counts: counts({ visitors: 1 }) })).el;
    };
    expect(textOf(at(10))).toContain('visitors.count.one');
    expect(at(10).querySelector('[data-testid=over-limit]')).toBeNull();
    expect(at(null).querySelector('[data-testid=over-limit]')).toBeNull();
    expect(textOf(at(8))).toContain('visitors.over.other');
  });

  it('leaves the visitors out of the figure over the enrolled', () => {
    const { el } = render(
      sessionDetail({
        counts: counts({
          enrolled: { ...counts().enrolled, total: 10 },
          coming: { ...counts().coming, total: 11 },
          visitors: 1,
        }),
      }),
    );
    expect(textOf(el.querySelector<HTMLElement>('.display-num')!).trim()).toBe('10/10');
  });

  it('asks to unblock spots blocked for this date', () => {
    const { el, component } = render(sessionDetail({ open_spots_blocked: true }), true);
    const unblock = vi.fn();
    component.unblock.subscribe(unblock);
    expect(textOf(el)).toContain('session.spotsBlockedSession');
    clickButton(el, 'calendar.unblockSpots');
    expect(unblock).toHaveBeenCalled();
  });
});
