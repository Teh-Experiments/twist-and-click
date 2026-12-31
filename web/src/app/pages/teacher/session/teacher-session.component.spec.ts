import { notFoundError } from '../../../../testing/auth.fixtures';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { TeacherSessionDetail } from '../../../core/school.model';
import { TeacherApiService } from '../../../core/teacher-api.service';
import { inHours, visitor } from '../../../../testing/fixtures';
import {
  clickButton,
  formDialogs,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  later,
} from '../../../../testing/providers';
import { recap } from '../../../../testing/recaps.fixtures';
import { SessionRecapComponent } from '../../../shared/recaps/session-recap/session-recap.component';
import { teacherSessionDetail } from '../../../../testing/teacher.fixtures';
import { CannotTeachComponent } from './cannot-teach/cannot-teach.component';
import { SchoolClockService } from '../../../core/school-clock.service';
import { TeacherSessionComponent } from './teacher-session.component';

describe('TeacherSessionComponent', () => {
  async function render(
    detail: TeacherSessionDetail = teacherSessionDetail(),
    load = vi.fn(() => Promise.resolve({ data: detail })),
    dialogs = mockDialogs(),
  ) {
    const api = mockService(TeacherApiService, {
      session: load,
      markNoShow: vi.fn().mockResolvedValue({}),
      recordNotice: vi.fn().mockResolvedValue({}),
      removeNoShow: vi.fn().mockResolvedValue({}),
      addVisitor: vi.fn().mockResolvedValue({}),
      removeVisitor: vi.fn().mockResolvedValue({}),
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [TeacherSessionComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(TeacherSessionComponent);
    fixture.componentRef.setInput('id', String(detail.id));
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  it('adds whoever turned up for this class only, and takes back their own', async () => {
    const visiting = { name: 'Rui', role: 'leader', note: null };
    const { el, fixture, api, notify } = await render(
      teacherSessionDetail({ visitors: [visitor({ mine: true })] }),
      undefined,
      formDialogs(visiting, undefined, true, false),
    );
    const click = async (text: string) => {
      clickButton(el, text);
      await settle(fixture);
    };
    await click('visitors.add');
    expect(api.addVisitor).toHaveBeenCalledWith(100, visiting);
    expect(notify.success).toHaveBeenCalledWith('visitors.added');
    await click('visitors.add');
    expect(api.addVisitor).toHaveBeenCalledTimes(1);
    await click('visitors.remove');
    expect(api.removeVisitor).toHaveBeenCalledWith(80);
    await click('visitors.remove');
    expect(api.removeVisitor).toHaveBeenCalledTimes(1);
  });

  it('shows the date with names only, no links to students and no spot to release', async () => {
    const { el } = await render();
    const text = textOf(el);
    expect(text).toContain('Lindy Hop · Beginners');
    expect(text).toContain('Big room');
    expect(text).toContain('Marta');
    expect(text).toContain('Pablo Díaz');
    expect(text).toContain('Eva Ruiz');
    expect(el.querySelector('a[href*="/manager/students"]')).toBeNull();
    expect(text).not.toContain('spots.managerRelease');
    expect(text).toContain('teacher.noShowHelp');
  });

  it("marks who didn't come once started, and takes back only such marks", async () => {
    const { fixture, el, api, notify } = await render();
    expect(textOf(el)).toContain('absences.noShowShort');
    // Sara gave notice herself: nothing to undo there.
    expect(
      [...el.querySelectorAll('button')]
        .filter((b) => b.textContent?.includes('session.undoNoShow'))
        .map((b) => b.disabled),
    ).toEqual([false]);
    expect(textOf(el.querySelector('[data-testid=not-theirs]')!)).toContain('teacher.notTheirs');

    clickButton(el, 'session.markNoShow');
    await settle(fixture);
    expect(api.markNoShow).toHaveBeenCalledWith(100, 30);
    expect(notify.success).toHaveBeenCalledWith('common.saved');

    clickButton(el, 'session.undoNoShow');
    await settle(fixture);
    expect(api.removeNoShow).toHaveBeenCalledWith(71, false);

    api.removeNoShow.mockRejectedValue(new Error('x'));
    clickButton(el, 'session.undoNoShow');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('records what a student told them before the class, and takes back only that', async () => {
    const [coming, , gaveNotice] = teacherSessionDetail().students;
    const notice = { id: 80, late: false, by_manager: true, mine: true };
    const { fixture, el, api } = await render(
      teacherSessionDetail({
        starts_at: inHours(5),
        ends_at: inHours(6),
        students: [coming, { ...coming, user_id: 35, absence: notice }, gaveNotice],
      }),
    );
    expect(textOf(el)).toContain('teacher.noShowLater');
    // Their own note, not the school's.
    expect(textOf(el)).toContain('absences.byYou');
    expect(textOf(el)).not.toContain('absences.byManager');
    expect(textOf(el)).not.toContain('session.markNoShow');
    clickButton(el, 'session.markAbsent');
    await settle(fixture);
    expect(api.recordNotice).toHaveBeenCalledWith(100, 30);
    expect(api.markNoShow).not.toHaveBeenCalled();
    clickButton(el, 'session.undoNoShow');
    await settle(fixture);
    expect(api.removeNoShow).toHaveBeenCalledWith(80, false);
  });

  it('takes back a mark that others count on once the teacher agrees', async () => {
    const { fixture, el, api } = await render(undefined, undefined, mockDialogs(true));
    api.removeNoShow.mockRejectedValueOnce(
      new HttpErrorResponse({
        status: 409,
        error: { message: 'A recovery was used', confirm_required: true },
      }),
    );
    clickButton(el, 'session.undoNoShow');
    await settle(fixture);
    expect(api.removeNoShow.mock.calls.map((c) => c[1])).toEqual([false, true]);
  });

  it("offers to say they can't teach it, only on their own classes to come", async () => {
    const ahead = { starts_at: inHours(5), ends_at: inHours(6) };
    const { fixture, el, api } = await render(teacherSessionDetail(ahead));
    const own = fixture.debugElement.query(By.directive(CannotTeachComponent));
    own.componentInstance.changed.emit();
    await settle(fixture);
    expect(api.session).toHaveBeenCalledTimes(2);
    expect(el.querySelector('app-cannot-teach')).not.toBeNull();
    for (const other of [teacherSessionDetail({ ...ahead, mine: false }), teacherSessionDetail()]) {
      TestBed.resetTestingModule();
      expect((await render(other)).el.querySelector('app-cannot-teach')).toBeNull();
    }
  });

  it('says nothing about marks on a cancelled date', async () => {
    const { el } = await render(
      teacherSessionDetail({ status: 'cancelled', cancel_reason: 'manual' }),
    );
    expect(el.querySelector('[data-testid="no-show-help"]')).toBeNull();
    expect(textOf(el)).toContain('common.cancelled');
  });

  it('steps to the next date of the class and reports a failed load', async () => {
    const { fixture, el, api, notify } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    clickButton(el, 'session.previousDate');
    await settle(fixture);
    expect(navigate).toHaveBeenCalledWith(['/teacher/sessions', 99], { replaceUrl: true });
    api.session.mockRejectedValue(new Error('x'));
    await fixture.componentInstance['loaded'].reload();
    expect(notify.error).toHaveBeenCalled();
  });

  it('lets nothing be done to the last date while the next one is on its way', async () => {
    const { fixture, el, api } = await render();
    const still = () => {
      const roster = el.querySelector<HTMLElement>('app-session-roster')!;
      return !!roster.inert || !!roster.closest<HTMLElement>('.page-main')?.parentElement!.inert;
    };
    expect(still()).toBe(false);
    const next = later<{ data: ReturnType<typeof teacherSessionDetail> }>();
    api.session.mockReturnValueOnce(next.promise);
    fixture.componentRef.setInput('id', '101');
    await settle(fixture);
    expect(still()).toBe(true);
    next.resolve({ data: teacherSessionDetail({ id: 101 }) });
    await settle(fixture);
    expect(still()).toBe(false);
  });

  it('says that a deleted date is no longer here', async () => {
    const { fixture, el, api } = await render();
    api.session.mockRejectedValue(notFoundError);
    fixture.componentRef.setInput('id', '12345');
    await settle(fixture);
    expect(textOf(el)).toContain('common.notFound');
    expect(textOf(el)).not.toContain('common.tryAgain');
  });

  it('has the recap of a class that ended, and loads the date again when it changes', async () => {
    const { fixture, el, api } = await render(
      teacherSessionDetail({ recap: recap(), can_add_recap: true }),
    );
    expect(textOf(el)).toContain('Swingout from closed');
    fixture.debugElement
      .query(By.directive(SessionRecapComponent))
      .componentInstance.changed.emit();
    await settle(fixture);
    expect(api.session).toHaveBeenCalledTimes(2);
  });

  it('offers to write notes in a school without recap videos', async () => {
    const { el } = await render(teacherSessionDetail({ can_add_note: true }));
    expect(el.querySelector('[data-testid="add-notes"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="add-recap"]')).toBeNull();
  });

  it('offers to try again when the date could not be loaded', async () => {
    const detail = teacherSessionDetail();
    const load = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue({ data: detail });
    const { fixture, el } = await render(detail, load);
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('Pablo Díaz');
  });

  it('loads again when they come back, perhaps because of a notification', async () => {
    const { api, fixture } = await render();
    TestBed.inject(SchoolClockService).cameBack();
    await settle(fixture);
    expect(api.session).toHaveBeenCalledTimes(2);
  });
});
