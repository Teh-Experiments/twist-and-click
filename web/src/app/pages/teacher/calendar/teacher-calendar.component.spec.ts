import { TestBed } from '@angular/core/testing';
import { TeacherApiService } from '../../../core/teacher-api.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import {
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { teacherSession } from '../../../../testing/teacher.fixtures';
import { TeacherCalendarComponent } from './teacher-calendar.component';

describe('TeacherCalendarComponent', () => {
  async function render(scope: 'all' | 'assigned' = 'assigned', fail = false) {
    const sessions = [
      teacherSession({ id: 1, date: '2026-12-22' }),
      teacherSession({ id: 2, date: '2026-12-23', mine: false, holiday: null }),
    ];
    const api = mockService(TeacherApiService, {
      sessions: fail
        ? vi.fn().mockRejectedValue(new Error('x'))
        : vi.fn().mockResolvedValue({ data: sessions, timezone: 'Europe/Madrid', scope }),
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [TeacherCalendarComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    TestBed.inject(SchoolClockService).now.set(new Date('2026-12-21T10:00:00Z').getTime());
    const fixture = TestBed.createComponent(TeacherCalendarComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  it("shows the week's dates, linking to the teacher's page, without the pencil", async () => {
    const { el, api } = await render();
    expect(api.sessions).toHaveBeenCalledWith('2026-12-21', '2026-12-27');
    expect(textOf(el)).toContain('teacher.seesOwn');
    expect(el.querySelector('[data-testid="calendar-link"]')!.getAttribute('href')).toBe(
      '/profile#calendar',
    );
    const links = [...el.querySelectorAll<HTMLAnchorElement>('a[href^="/teacher/sessions/"]')];
    expect(links.length).toBeGreaterThan(0);
    expect(el.querySelector('[data-testid="edit-weekly"]')).toBeNull();
    expect(el.querySelector('[data-mine]')).toBeNull();
  });

  it('outlines their own classes when they see every class', async () => {
    const { el } = await render('all');
    expect(textOf(el)).toContain('teacher.seesAll');
    expect(el.querySelectorAll('[data-mine]').length).toBeGreaterThan(0);
  });

  it('moves by week and back to today', async () => {
    const { fixture, el, api } = await render();
    clickButton(el, 'calendar.next');
    await settle(fixture);
    expect(api.sessions).toHaveBeenLastCalledWith('2026-12-28', '2027-01-03');
    expect(textOf(el)).toContain('calendar.empty');
    clickButton(el, 'calendar.today');
    await settle(fixture);
    expect(api.sessions).toHaveBeenLastCalledWith('2026-12-21', '2026-12-27');
  });

  it('offers to try again when the week could not be loaded', async () => {
    const { el, api, fixture } = await render('assigned', true);
    expect(textOf(el)).toContain('common.loadFailed');
    expect(textOf(el)).not.toContain('calendar.noClasses');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(api.sessions).toHaveBeenCalledTimes(2);
  });
});
