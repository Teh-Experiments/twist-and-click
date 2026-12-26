import { TestBed } from '@angular/core/testing';
import { StudentSession } from '../../../core/school.model';
import { inHours, studentSession } from '../../../../testing/fixtures';
import { clickButton, provideTestApp, textOf } from '../../../../testing/providers';
import { SessionActionsComponent } from './session-actions.component';

describe('SessionActionsComponent', () => {
  function render(over: Partial<StudentSession>, readonly = false) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [SessionActionsComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(SessionActionsComponent);
    fixture.componentRef.setInput('session', studentSession({ date: '2999-01-01', ...over }));
    fixture.componentRef.setInput('readonly', readonly);
    const sent: string[] = [];
    fixture.componentInstance.report.subscribe(() => sent.push('report'));
    fixture.componentInstance.withdraw.subscribe(() => sent.push('withdraw'));
    fixture.componentInstance.release.subscribe(() => sent.push('release'));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { el, text: textOf(el), buttons: el.querySelectorAll('button').length, sent };
  }
  const absence = { id: 1, late: false, noticed_at: '2026-12-21T10:00:00Z' };

  it('has the one button that fits each date', () => {
    const come = render({});
    clickButton(come.el, 'absences.cantAttend');
    expect(come.sent).toEqual(['report']);

    const notice = render({ absence, can_withdraw: true });
    expect(notice.text).toContain('absences.notGoing');
    clickButton(notice.el, 'absences.withdraw');
    expect(notice.sent).toEqual(['withdraw']);

    const spot = render({ my_spot: { id: 1, role: 'leader' } });
    clickButton(spot.el, 'spots.release');
    expect(spot.sent).toEqual(['release']);
  });

  it('only says how the date stands when there is nothing to do', () => {
    expect(render({ status: 'cancelled', cancel_reason: 'manual' }).text).toContain(
      'calendar.cancelled',
    );
    expect(render({ status: 'cancelled', cancel_reason: 'holiday' }).text.trim()).toBe('');
    expect(render({ paused: true }).text).toContain('pauses.onPause');
    expect(render({ absence: { ...absence, late: true } }).text).toContain('absences.notGoingLate');
    expect(render({ can_report: false, limit_reached: true }).text).toContain(
      'absences.limitShort',
    );
    expect(render({ my_spot: { id: 1, role: 'leader' }, starts_at: inHours(-0.2) }).buttons).toBe(
      0,
    );
    // Going on already: too late for a notice.
    expect(render({ can_report: true, starts_at: inHours(-0.2) }).buttons).toBe(0);
  });

  it('says why a notice cannot be withdrawn, until the class starts', () => {
    const kept = { absence: { ...absence, kept_because: 'recovery' as const } };
    expect(render(kept).text).toContain('absences.kept.recovery');
    expect(render(kept, true).text).not.toContain('absences.kept');
    expect(render({ ...kept, starts_at: inHours(-0.2) }).text).not.toContain('absences.kept');
  });

  it('leaves the buttons out where they are elsewhere on the screen', () => {
    expect(render({}, true).buttons).toBe(0);
    expect(render({ absence, can_withdraw: true }, true).buttons).toBe(0);
    expect(render({ my_spot: { id: 1, role: 'leader' } }, true).buttons).toBe(0);
  });
});
