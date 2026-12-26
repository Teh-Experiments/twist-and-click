import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SchoolClockService } from '../../../core/school-clock.service';
import { calendarSession } from '../../../../testing/fixtures';
import { clickButton, provideTestApp, renderHost, textOf } from '../../../../testing/providers';
import { CalendarService } from '../calendar.service';
import { WeekViewComponent } from './week-view.component';

@Component({
  imports: [WeekViewComponent],
  template: `
    <app-week-view
      [days]="days()"
      [waiting]="waiting()"
      [alsoOn]="alsoOn"
      [emptyNote]="emptyNote()"
      [(selected)]="selected"
    >
      <ng-template #action let-day
        ><button type="button">add {{ day.day }}</button></ng-template
      >
      <ng-template #items let-day let-compact="compact">
        @for (s of day.sessions; track s.id) {
          <i>{{ s.date }}{{ compact ? ' narrow' : '' }}</i>
        }
      </ng-template>
    </app-week-view>
  `,
})
class HostComponent {
  readonly days = signal(
    new CalendarService().week('2026-12-21', [calendarSession({ date: '2026-12-22' })], 'en'),
  );
  readonly waiting = signal(false);
  readonly emptyNote = signal(true);
  readonly selected = signal('2026-12-22');
  readonly alsoOn = (date: string) => date === '2026-12-26';
}

describe('WeekViewComponent', () => {
  function render() {
    TestBed.configureTestingModule({ imports: [HostComponent], providers: [provideTestApp()] });
    TestBed.inject(SchoolClockService).now.set(Date.parse('2026-12-21T10:00:00Z'));
    const { el, fixture, host } = renderHost(HostComponent, true);
    const [phone, week] = [...el.querySelector('app-week-view')!.children] as HTMLElement[];
    return { el, fixture, host, phone, week };
  }

  it('shows the chosen day on phones and the whole week on wide screens', () => {
    const { phone, week, fixture, host } = render();
    expect([...phone.querySelectorAll('i')].map((i) => i.textContent)).toEqual(['2026-12-22']);
    expect([...week.querySelectorAll('i')].map((i) => i.textContent)).toEqual([
      '2026-12-22 narrow',
    ]);
    expect(week.querySelectorAll('section')).toHaveLength(7);
    expect(textOf(phone)).toContain('add 22');
    clickButton(phone, '23');
    fixture.detectChanges();
    expect(host.selected()).toBe('2026-12-23');
    expect(textOf(phone)).toContain('calendar.noClasses');
  });

  it('gives the room to the days with something on them', () => {
    const columns = render().week.style.gridTemplateColumns;
    expect(columns.match(/0\.5fr/g)).toHaveLength(5);
    expect(columns.match(/ 1fr/g)).toHaveLength(2);
  });

  it('says a week is empty only once it has loaded', () => {
    const { el, fixture, host } = render();
    expect(textOf(el)).not.toContain('calendar.empty');
    host.days.set(new CalendarService().week('2026-12-28', [], 'en'));
    host.waiting.set(true);
    fixture.detectChanges();
    expect(textOf(el)).not.toContain('calendar.empty');
    expect(textOf(el)).not.toContain('calendar.noClasses');
    host.waiting.set(false);
    fixture.detectChanges();
    expect(textOf(el)).toContain('calendar.empty');
    host.emptyNote.set(false);
    fixture.detectChanges();
    expect(textOf(el)).not.toContain('calendar.empty');
  });
});
