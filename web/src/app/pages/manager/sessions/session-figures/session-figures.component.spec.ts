import { TestBed } from '@angular/core/testing';
import { SessionDetail } from '../../../../core/school.model';
import { sessionDetail } from '../../../../../testing/fixtures';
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
    fixture.componentRef.setInput('coming', 3);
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

  it('asks to unblock spots blocked for this date', () => {
    const { el, component } = render(sessionDetail({ open_spots_blocked: true }), true);
    const unblock = vi.fn();
    component.unblock.subscribe(unblock);
    expect(textOf(el)).toContain('session.spotsBlockedSession');
    clickButton(el, 'calendar.unblockSpots');
    expect(unblock).toHaveBeenCalled();
  });
});
