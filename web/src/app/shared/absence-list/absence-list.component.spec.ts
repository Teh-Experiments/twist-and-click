import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SchoolClockService } from '../../core/school-clock.service';
import { Absence } from '../../core/school.model';
import { absence, inHours } from '../../../testing/fixtures';
import { clickButton, provideTestApp, textOf } from '../../../testing/providers';
import { AbsenceListComponent } from './absence-list.component';

@Component({
  imports: [AbsenceListComponent],
  template: `<app-absence-list
    [absences]="absences()"
    [canWithdraw]="canWithdraw()"
    [recaps]="recaps"
    (withdraw)="withdrawn = $event"
  />`,
})
class Host {
  absences = signal<Absence[]>([
    absence({ late: true, by_manager: true }),
    absence({ id: 61, can_withdraw: true }),
  ]);
  canWithdraw = signal(true);
  /** The date of both absences has a recap video. */
  recaps = new Map([[absence().session.id, 5]]);
  withdrawn: Absence | null = null;
}

describe('AbsenceListComponent', () => {
  function render() {
    TestBed.configureTestingModule({ imports: [Host], providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, host: fixture.componentInstance };
  }

  it('lists each absence as in time or late', () => {
    const { el } = render();
    expect(textOf(el)).toContain('absences.lateShort');
    expect(textOf(el)).toContain('absences.inTimeShort');
    expect(textOf(el)).toContain('absences.byManager');
    expect(textOf(el)).toContain('Lindy Hop');
  });

  it('says when they gave no notice at all', () => {
    const { fixture, el, host } = render();
    host.absences.set([absence({ late: true, no_show: true })]);
    fixture.detectChanges();
    expect(textOf(el)).toContain('absences.noShowShort');
    expect(textOf(el)).not.toContain('absences.lateShort');
  });

  it('says that a notice inside a pause counts for nothing, not that it was in time', () => {
    const { fixture, el, host } = render();
    host.absences.set([absence({ paused: true })]);
    fixture.detectChanges();
    expect(textOf(el)).toContain('absences.pausedShort');
    expect(textOf(el)).toContain('absences.pausedHelp');
    expect(textOf(el)).not.toContain('absences.inTimeShort');
  });

  it('links to the recap video of the dates that have one', () => {
    const { el } = render();
    expect(el.querySelector('[data-testid="watch-recap"]')!.getAttribute('href')).toBe(
      '/student/recaps/5',
    );
  });

  it('lets the student withdraw the ones still open', () => {
    const { el, host } = render();
    clickButton(el, 'absences.withdraw');
    expect(host.withdrawn?.id).toBe(61);
  });

  it('hides Withdraw where it is not allowed', () => {
    const { el, host, fixture } = render();
    host.canWithdraw.set(false);
    fixture.detectChanges();
    expect(textOf(el)).not.toContain('absences.withdraw');
  });

  it('stops offering it when the deadline passes with the page open', () => {
    const { el, host, fixture } = render();
    host.absences.set([absence({ can_withdraw: true, deadline: inHours(1) })]);
    fixture.detectChanges();
    expect(textOf(el)).toContain('absences.withdraw');
    const clock = TestBed.inject(SchoolClockService);
    clock.now.set(clock.now() + 2 * 3600_000);
    fixture.detectChanges();
    expect(textOf(el)).not.toContain('absences.withdraw');
    expect(textOf(el)).toContain('absences.kept.deadline');
  });

  it('says why one cannot be withdrawn, and nothing of a class that was cancelled', () => {
    const { el, host, fixture } = render();
    host.absences.set([absence({ can_withdraw: false, kept_because: 'recovery' })]);
    fixture.detectChanges();
    expect(textOf(el)).toContain('absences.kept.recovery');
    const session = { ...absence().session, status: 'cancelled' as const };
    host.absences.set([absence({ can_withdraw: true, kept_because: 'school', session })]);
    fixture.detectChanges();
    expect(textOf(el)).toContain('common.cancelled');
    for (const gone of ['absences.withdraw', 'absences.inTimeShort', 'absences.kept'])
      expect(textOf(el)).not.toContain(gone);
  });
});
