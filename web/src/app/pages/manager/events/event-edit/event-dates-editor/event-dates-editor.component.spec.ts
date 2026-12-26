import { Component, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { clickButton, renderHost, textOf } from '../../../../../../testing/providers';
import { EventConflict } from '../../../../../core/models/event.model';
import { DateForm, emptyDate } from '../event-form.utils';
import { EventDatesEditorComponent } from './event-dates-editor.component';

@Component({
  imports: [EventDatesEditorComponent],
  template: `<app-event-dates-editor
    [dates]="f.dates"
    [conflicts]="conflicts()"
    (add)="added = added + 1"
    (repeat)="repeated = repeated + 1"
    (remove)="removed = $event"
  />`,
})
class Host {
  readonly model = signal<{ dates: DateForm[] }>({
    dates: [
      { ...emptyDate('2026-12-18'), starts_at: '20:00', ends_at: '22:00' },
      { ...emptyDate('2027-04-23'), ends_on: '2027-04-25', note: 'Festival' },
    ],
  });
  readonly f = form(this.model);
  readonly conflicts = signal<EventConflict[]>([]);
  added = 0;
  repeated = 0;
  removed = -1;
}

describe('EventDatesEditorComponent', () => {
  it('shows a row per date and edits them', () => {
    const { el, host, fixture } = renderHost(Host);
    expect(el.querySelectorAll('[data-testid="event-date"]')).toHaveLength(2);
    const day = el.querySelector<HTMLInputElement>('#ed-day-0')!;
    expect(day.value).toBe('2026-12-18');
    expect(el.querySelector<HTMLInputElement>('#ed-note-1')!.value).toBe('Festival');
    const from = el.querySelector<HTMLInputElement>('#ed-from-0')!;
    from.value = '21:00';
    from.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(host.model().dates[0].starts_at).toBe('21:00');
  });

  it('asks the page to add, repeat or take away dates', () => {
    const { el, host } = renderHost(Host);
    clickButton(el, 'events.form.addDate');
    clickButton(el, 'events.form.repeat');
    el.querySelectorAll<HTMLButtonElement>('[aria-label="events.form.removeDate"]')[1].click();
    expect([host.added, host.repeated, host.removed]).toEqual([1, 1, 1]);
  });

  it('warns under the dates a class or holiday falls on', () => {
    const { el, host, fixture } = renderHost(Host);
    host.conflicts.set([
      { date: '2026-12-18', kind: 'class', name: 'Lindy 1 20:00' },
      { date: '2026-12-18', kind: 'event', name: 'Social 21:00' },
      { date: '2027-04-24', kind: 'holiday', name: 'Easter' },
      { date: '2027-05-01', kind: 'holiday', name: 'Labour day' },
    ]);
    fixture.detectChanges();
    const rows = [...el.querySelectorAll<HTMLElement>('[data-testid="event-date"]')];
    expect(textOf(rows[0])).toContain('events.form.roomBusy');
    expect(textOf(rows[0])).toContain('events.form.roomTaken');
    expect(textOf(rows[1])).toContain('events.form.onHoliday');
    expect(el.querySelectorAll('[data-testid="date-warning"]')).toHaveLength(3);
  });

  it('says what students see without dates', () => {
    const { el, host, fixture } = renderHost(Host);
    host.model.set({ dates: [] });
    fixture.detectChanges();
    expect(textOf(el)).toContain('events.form.noDates');
  });
});
