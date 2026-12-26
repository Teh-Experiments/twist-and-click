import { Component, signal } from '@angular/core';
import { clickButton, renderHost, textOf } from '../../../../../testing/providers';
import { CalendarView } from '../student-calendar.service';
import { AgendaHeaderComponent } from './agenda-header.component';

@Component({
  imports: [AgendaHeaderComponent],
  template: `<app-agenda-header
    [view]="view()"
    [folded]="folded()"
    [classes]="4"
    month="2027-02-01"
    (fold)="did('fold')"
    (showMonth)="did('month')"
    (showUpcoming)="did('upcoming')"
    (move)="did($event)"
  />`,
})
class Host {
  readonly view = signal<CalendarView>('upcoming');
  readonly folded = signal(false);
  readonly did = vi.fn();
}

describe('AgendaHeaderComponent', () => {
  it('folds the next days down to how many classes there are', () => {
    const { fixture, el, host } = renderHost(Host);
    const title = el.querySelector('[data-testid="fold-agenda"]')!;
    expect(title.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('[data-testid="agenda-summary"]')).toBeNull();
    clickButton(el, 'student.fullMonth');
    clickButton(el, 'student.nextDays');
    expect(host.did.mock.calls).toEqual([['month'], ['fold']]);

    host.folded.set(true);
    fixture.detectChanges();
    expect(title.getAttribute('aria-expanded')).toBe('false');
    expect(textOf(el)).toContain('progress.classes.other');
    expect(textOf(el)).not.toContain('student.fullMonth');
  });

  it('goes from month to month and back to the next days', () => {
    const { fixture, el, host } = renderHost(Host);
    host.view.set('month');
    fixture.detectChanges();
    expect(textOf(el)).toContain('febrero de 2027');
    clickButton(el, 'student.prevMonth');
    clickButton(el, 'student.nextMonth');
    clickButton(el, 'student.backToUpcoming');
    expect(host.did.mock.calls).toEqual([[-1], [1], ['upcoming']]);
  });
});
