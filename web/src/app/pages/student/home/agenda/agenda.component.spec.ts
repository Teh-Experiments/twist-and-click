import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SchoolEventsService } from '../../../../core/school-events.service';
import { StudentCalendar } from '../../../../core/school.model';
import { StudentApiService } from '../../../../core/student-api.service';
import { addDays, toIsoDate } from '../../../../shared/dates.utils';
import { eventDate, schoolEvent } from '../../../../../testing/events.fixtures';
import { holiday, inHours, studentSession } from '../../../../../testing/fixtures';
import {
  clickButton,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../testing/providers';
import { SessionActions } from '../../session-actions/session-actions.utils';
import { AgendaComponent } from './agenda.component';

const today = toIsoDate(new Date());

function dates(over: Partial<StudentCalendar> = {}): StudentCalendar {
  return {
    data: [
      studentSession({ id: 1, date: addDays(today, 1) }),
      studentSession({ id: 2, date: addDays(today, 3), can_report: true }),
      studentSession({ id: 5, date: addDays(today, 8), status: 'cancelled' }),
      // Beyond the two weeks shown.
      studentSession({ id: 6, date: addDays(today, 20) }),
    ],
    holidays: [holiday({ starts_on: addDays(today, 10), ends_on: addDays(today, 10) })],
    timezone: 'Europe/Madrid',
    notice_hours: 4,
    absence_limit: null,
    ...over,
  };
}

@Component({
  imports: [AgendaComponent],
  template: '<app-agenda [ahead]="ahead()" [nextId]="1" [actions]="actions" />',
})
class Host {
  readonly agenda = viewChild.required(AgendaComponent);
  readonly ahead = signal(dates());
  readonly done: unknown[] = [];
  readonly actions = {
    busy: signal(false),
    report: (s: { id: number }) => this.done.push(['report', s.id]),
    withdraw: (s: { id: number }) => this.done.push(['withdraw', s.id]),
    release: (s: { id: number }) => this.done.push(['release', s.id]),
    goAway: () => this.done.push('away'),
  } as unknown as SessionActions;
}

describe('AgendaComponent', () => {
  async function render(ahead = dates()) {
    const api = mockService(StudentApiService, { sessions: vi.fn().mockResolvedValue(ahead) });
    TestBed.configureTestingModule({
      imports: [Host],
      providers: [provideTestApp(), api.provider],
    });
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.ahead.set(ahead);
    await settle(fixture);
    return {
      fixture,
      host: fixture.componentInstance,
      el: fixture.nativeElement as HTMLElement,
      sessions: api.mock.sessions,
    };
  }
  const list = (el: HTMLElement) => el.querySelector('ol');
  const rows = (el: HTMLElement) => el.querySelectorAll('app-session-actions').length;

  beforeEach(() => localStorage.clear());

  it('lists the next two weeks, asking for nothing', async () => {
    const { el, sessions } = await render();
    expect(rows(el)).toBe(3);
    expect(textOf(el)).toContain('Christmas');
    expect(sessions).not.toHaveBeenCalled();
  });

  it('gives each class its buttons, except the one at the top of the page', async () => {
    const mine = dates({
      data: [
        studentSession({ id: 1, date: addDays(today, 1), can_report: true }),
        studentSession({ id: 2, date: addDays(today, 2), can_report: true }),
        studentSession({
          id: 3,
          date: addDays(today, 3),
          can_withdraw: true,
          absence: { id: 9, late: false },
        }),
        studentSession({ id: 4, date: addDays(today, 4), my_spot: { id: 5, role: 'leader' } }),
      ],
    });
    const { el, host } = await render(mine);
    clickButton(el, 'absences.cantAttend');
    clickButton(el, 'absences.withdraw');
    clickButton(el, 'spots.release');
    clickButton(el, 'away.open');
    expect(host.done).toEqual([['report', 2], ['withdraw', 3], ['release', 4], 'away']);
  });

  it('folds down to how many classes there are, and remembers it', async () => {
    const { el, fixture } = await render();
    const title = el.querySelector('[data-testid="fold-agenda"]')!;
    expect(title.getAttribute('aria-expanded')).toBe('true');
    clickButton(el, 'student.nextDays');
    await settle(fixture);
    expect(title.getAttribute('aria-expanded')).toBe('false');
    expect(list(el)).toBeNull();
    expect(textOf(el)).not.toContain('student.fullMonth');
    // Three classes in those days, one of them cancelled.
    expect(textOf(el.querySelector('[data-testid="agenda-summary"]')!)).toContain(
      'progress.classes.other',
    );
    TestBed.resetTestingModule();
    const again = await render();
    expect(list(again.el)).toBeNull();
    clickButton(again.el, 'student.nextDays');
    await settle(again.fixture);
    expect(list(again.el)).not.toBeNull();
  });

  it("shows the school's events on their days, also on one without classes", async () => {
    const { el, fixture } = await render();
    TestBed.inject(SchoolEventsService).events.set([
      schoolEvent({ name: 'Friday social', dates: [eventDate({ starts_on: addDays(today, 3) })] }),
      schoolEvent({
        id: 8,
        name: 'Lone party',
        dates: [eventDate({ id: 2, starts_on: addDays(today, 5) })],
      }),
    ]);
    fixture.detectChanges();
    const events = [...el.querySelectorAll<HTMLElement>('[data-testid="agenda-event"]')];
    expect(events.map((e) => textOf(e)).join()).toMatch(/Friday social.*Lone party/s);
  });

  it('shows a whole month, moves between months and goes back', async () => {
    const { fixture, el, sessions, host } = await render();
    clickButton(el, 'student.fullMonth');
    await settle(fixture);
    const [year, month] = today.split('-').map(Number);
    const asked = (months: number) => [
      toIsoDate(new Date(year, month - 1 + months, 1, 12)),
      toIsoDate(new Date(year, month + months, 0, 12)),
    ];
    expect(sessions).toHaveBeenLastCalledWith(...asked(0));
    clickButton(el, 'student.nextMonth');
    await settle(fixture);
    expect(sessions).toHaveBeenLastCalledWith(...asked(1));
    await host.agenda().reload();
    expect(sessions).toHaveBeenCalledTimes(3);
    clickButton(el, 'student.prevMonth');
    await settle(fixture);
    expect(sessions).toHaveBeenLastCalledWith(...asked(0));
    clickButton(el, 'student.backToUpcoming');
    await settle(fixture);
    expect(textOf(el)).toContain('student.nextDays');
  });

  it('offers to try again when a month could not be loaded', async () => {
    const { el, sessions, fixture } = await render();
    sessions.mockRejectedValueOnce(new Error('x'));
    clickButton(el, 'student.fullMonth');
    await settle(fixture);
    expect(textOf(el)).toContain('common.loadFailed');
    expect(textOf(el)).not.toContain('student.emptyMonth');
    sessions.mockResolvedValue(dates({ data: [], holidays: [] }));
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('student.emptyMonth');
  });

  it('leaves a class of today that is over to the month', async () => {
    const over = studentSession({ id: 9, date: today, ends_at: inHours(-1) });
    const { el, fixture } = await render(dates({ data: [over] }));
    expect(rows(el)).toBe(0);
    clickButton(el, 'student.fullMonth');
    await settle(fixture);
    expect(rows(el)).toBe(1);
  });
});
