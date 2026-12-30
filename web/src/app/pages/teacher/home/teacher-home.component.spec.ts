import { TestBed } from '@angular/core/testing';
import { SchoolClockService } from '../../../core/school-clock.service';
import { SessionService } from '../../../core/session.service';
import { TeacherApiService } from '../../../core/teacher-api.service';
import {
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { teacherSession, teacherUser } from '../../../../testing/teacher.fixtures';
import { SchoolEventsService } from '../../../core/school-events.service';
import { eventDate, schoolEvent } from '../../../../testing/events.fixtures';
import { TeacherHomeComponent } from './teacher-home.component';

describe('TeacherHomeComponent', () => {
  const now = new Date('2026-12-21T19:30:00Z').getTime();

  async function render(sessions = vi.fn()) {
    const api = mockService(TeacherApiService, { sessions });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [TeacherHomeComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    TestBed.inject(SessionService).user.set(teacherUser);
    TestBed.inject(SchoolClockService).now.set(now);
    const fixture = TestBed.createComponent(TeacherHomeComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  it("lists today's classes with a mark button once started, the week and the past week", async () => {
    const started = teacherSession({
      id: 1,
      date: '2026-12-21',
      starts_at: '2026-12-21T19:00:00Z',
      can_add_recap: true,
    });
    const evening = teacherSession({
      id: 2,
      date: '2026-12-21',
      starts_at: '2026-12-21T21:00:00Z',
    });
    const next = teacherSession({ id: 3, date: '2026-12-23' });
    const before = teacherSession({
      id: 4,
      date: '2026-12-16',
      ends_at: '2026-12-16T20:00:00Z',
      has_recap: true,
    });
    const off = teacherSession({ id: 5, date: '2026-12-22', status: 'cancelled' });
    const { el, api } = await render(
      vi.fn().mockResolvedValue({ data: [before, started, evening, off, next], scope: 'assigned' }),
    );
    expect(api.sessions).toHaveBeenCalledWith('2026-12-14', '2026-12-28');
    expect(textOf(el)).toContain('teacher.hello');
    const rows = [...el.querySelectorAll<HTMLAnchorElement>('[data-testid="teacher-session"]')];
    expect(rows.map((r) => r.getAttribute('href'))).toEqual([
      '/teacher/sessions/1',
      '/teacher/sessions/2',
      '/teacher/sessions/5',
      '/teacher/sessions/3',
      '/teacher/sessions/4',
    ]);
    expect(rows[0].querySelector('[data-testid="mark-cta"]')).not.toBeNull();
    expect(rows[1].querySelector('[data-testid="mark-cta"]')).toBeNull();
    expect(rows[0].querySelector('[data-testid="recap-cta"]')).not.toBeNull();
    expect(rows[1].querySelector('[data-testid="recap-cta"]')).toBeNull();
    expect(textOf(rows[0])).toContain('recaps.add');
    expect(textOf(rows[4])).toContain('recaps.has');
    expect(textOf(rows[2])).toContain('calendar.cancelled');
    expect(textOf(el)).toContain('teacher.recent');
    // Today and the coming days in the main column, the past week beside them.
    const main = el.querySelector<HTMLElement>('.page-split > .page-main')!;
    const side = el.querySelector<HTMLElement>('.page-split > .page-side')!;
    expect(main.querySelectorAll('[data-testid="teacher-session"]').length).toBe(4);
    expect(side.querySelectorAll('[data-testid="teacher-session"]').length).toBe(1);
    expect(textOf(side)).toContain('teacher.recent');
    // How many come, in words, and how many came to a class that is over.
    const coming = (row: HTMLElement) =>
      textOf(row.querySelector<HTMLElement>('[data-testid="coming"]')!);
    expect(coming(rows[0])).toContain('dashboard.coming');
    expect(coming(rows[4])).toContain('teacher.came');
    expect(rows[2].querySelector('[data-testid="coming"]')).toBeNull();
  });

  it('offers to write notes while no video can be added, until there are some', async () => {
    const today = { date: '2026-12-21', starts_at: '2026-12-21T19:00:00Z' };
    const data = [
      teacherSession({ id: 1, ...today }),
      teacherSession({ id: 2, ...today, has_recap: true }),
    ];
    const { el } = await render(vi.fn().mockResolvedValue({ data, scope: 'assigned' }));
    const cta = el.querySelectorAll<HTMLElement>('[data-testid="recap-cta"]');
    expect([...cta].map((c) => textOf(c).trim())).toEqual(['recaps.addNotes']);
  });

  it('offers to add the video while the class has only notes, except in the demo', async () => {
    const today = { date: '2026-12-21', starts_at: '2026-12-21T19:00:00Z', can_add_recap: true };
    const data = [
      teacherSession({ id: 1, ...today, has_recap: true, has_video: false }),
      teacherSession({ id: 2, ...today, has_recap: true, has_video: true }),
    ];
    const { fixture, el } = await render(vi.fn().mockResolvedValue({ data, scope: 'assigned' }));
    const cta = () =>
      [...el.querySelectorAll<HTMLElement>('[data-testid="recap-cta"]')].map((c) =>
        textOf(c).trim(),
      );
    expect(cta()).toEqual(['recaps.addVideo']);
    TestBed.inject(SessionService).demo.set(true);
    await settle(fixture);
    expect(cta()).toEqual([]);
  });

  it('shows the next school events', async () => {
    const { el } = await render(vi.fn().mockResolvedValue({ data: [], timezone: 'UTC' }));
    expect(el.querySelector('[data-testid="next-events"]')).toBeNull();
    TestBed.inject(SchoolEventsService).events.set([
      schoolEvent({ dates: [eventDate({ starts_on: '2026-12-23' })] }),
    ]);
    const fixture = TestBed.createComponent(TeacherHomeComponent);
    fixture.detectChanges();
    await settle(fixture);
    const root = fixture.nativeElement as HTMLElement;
    // Last on a phone, beside the classes on wide screens.
    expect(root.querySelector('.page-side a[href="/teacher/events/7"]')).not.toBeNull();
  });

  it('says when there is no class today and reports a failed load', async () => {
    const empty = await render(vi.fn().mockResolvedValue({ data: [], scope: 'assigned' }));
    expect(textOf(empty.el)).toContain('teacher.noneToday');
    TestBed.resetTestingModule();
    const failed = await render(vi.fn().mockRejectedValue(new Error('x')));
    expect(textOf(failed.el)).toContain('common.loadFailed');
  });

  it('asks for the new days at midnight', async () => {
    const { fixture, api } = await render(vi.fn().mockResolvedValue({ data: [] }));
    TestBed.inject(SchoolClockService).now.set(now + 24 * 3600_000);
    await settle(fixture);
    expect(api.sessions).toHaveBeenLastCalledWith('2026-12-15', '2026-12-29');
  });

  it('loads again when they come back, perhaps because of a notification', async () => {
    const { api, fixture } = await render(vi.fn().mockResolvedValue({ data: [] }));
    TestBed.inject(SchoolClockService).cameBack();
    await settle(fixture);
    expect(api.sessions).toHaveBeenCalledTimes(2);
  });
});
