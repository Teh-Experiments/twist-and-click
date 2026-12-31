import { notFoundError } from '../../../../../testing/auth.fixtures';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { SetupApiService } from '../../../../core/setup-api.service';
import { StudentsApiService } from '../../../../core/students-api.service';
import { EnrolmentsApiService } from '../../../../core/enrolments-api.service';
import { StatsApiService } from '../../../../core/stats-api.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { School } from '../../../../core/session.model';
import { SessionService } from '../../../../core/session.service';
import {
  absence,
  classSummary,
  enrolment,
  recoverySummary,
  student,
  studentStats,
  session,
  term,
} from '../../../../../testing/fixtures';
import { myLevels } from '../../../../../testing/progress.fixtures';
import {
  choose,
  clickButton,
  formDialogs,
  mockDialogs,
  mockNotify,
  mockService,
  mockServices,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
  StandIns,
} from '../../../../../testing/providers';
import { EnrolDialogComponent } from '../enrol-dialog/enrol-dialog.component';
import { MoveDialogComponent } from '../move-dialog/move-dialog.component';
import { CouplesService } from '../../../../shared/partners/couples.service';
import { ErasePersonService } from '../../../../shared/erase-person/erase-person.service';
import { TwoFactorOffService } from '../../../../shared/two-factor-off/two-factor-off.service';
import { StudentDetailComponent } from './student-detail.component';
import { StudentPausesComponent } from './student-pauses/student-pauses.component';

describe('StudentDetailComponent', () => {
  const eva = student({
    invitation_pending: true,
    invited_at: '2026-12-01T10:00:00Z',
    phone: '600 000 000',
    enrolments: [
      enrolment({ id: 41, class: classSummary({ weekday: 4 }) }),
      enrolment({ id: 42, class: classSummary({ weekday: 1, starts_at: '20:00' }) }),
      enrolment({ id: 43, class: classSummary({ weekday: 1, starts_at: '18:00' }) }),
      enrolment({ id: 45, class: classSummary({ weekday: 5 }), starts_on: '2026-10-05' }),
      enrolment({ id: 46, class: classSummary({ weekday: 6 }), ends_on: '2026-10-01' }),
      enrolment({
        id: 47,
        class: classSummary({ weekday: 7 }),
        starts_on: '2099-01-02',
        ends_on: '2099-02-01',
      }),
      enrolment({
        id: 44,
        role: null,
        term: { id: 6, name: 'Summer', starts_on: '2026-06-01', ends_on: '2026-08-31' },
      }),
    ],
  });

  // One notice this term (Autumn) and one in the term that ended (Summer).
  const notices = [
    absence(),
    absence({ id: 61, late: true, session: session({ id: 90, term_id: 6, date: '2026-07-07' }) }),
  ];

  async function render(
    dialogs = mockDialogs(),
    load = vi.fn().mockResolvedValue({ data: eva }),
    tab?: string,
    levels: StandIns<StudentsApiService>['levels'] = myLevels(),
    achievements = true,
  ) {
    const api = mockServices(
      [SetupApiService, StudentsApiService, EnrolmentsApiService, StatsApiService],
      {
        get: load,
        terms: [term()],
        studentStats: studentStats(),
        absences: { data: notices, ...recoverySummary() },
        levels: levels,
        update: UNUSED,
        invite: { invitation_sent: true },
        unenrol: UNUSED,
        changeRole: UNUSED,
        changePlan: UNUSED,
        changeDates: UNUSED,
        useRecovery: recoverySummary({ recoveries: 1, recoveries_used: 2 }),
        undoRecovery: recoverySummary({ recoveries: 3, recoveries_used: 0, recovery_uses: [] }),
      },
    );
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [StudentDetailComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    TestBed.inject(SchoolClockService).now.set(Date.parse('2026-12-21T12:00:00Z'));
    TestBed.inject(SessionService).school.set({
      name: 'Swing',
      timezone: 'Europe/Madrid',
      locale: 'es',
      achievements,
    } as School);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const fixture = TestBed.createComponent(StudentDetailComponent);
    fixture.componentRef.setInput('id', '20');
    if (tab) fixture.componentRef.setInput('tab', tab);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
      dialogs,
      navigate,
    };
  }

  afterEach(() => vi.unstubAllGlobals());

  it('says when the student was never invited, and invites them', async () => {
    const load = vi.fn().mockResolvedValue({
      data: student({ never_invited: true, invitation_pending: false, invited_at: null }),
    });
    const { fixture, el, api } = await render(mockDialogs(), load);
    expect(textOf(el)).toContain('students.neverInvited');
    expect(textOf(el)).toContain('students.neverInvitedHelp');
    clickButton(el, 'students.sendInvitation');
    await settle(fixture);
    expect(api.invite).toHaveBeenCalled();
  });

  it('offers to turn off two-step login when the student has it on', async () => {
    const load = vi.fn().mockResolvedValue({ data: student({ two_factor: true }) });
    const off = mockService(TwoFactorOffService, { turnOff: UNUSED });
    TestBed.overrideProvider(TwoFactorOffService, { useValue: off.mock });
    const { fixture, el } = await render(mockDialogs(true), load);
    load.mockResolvedValue({ data: student({ two_factor: false }) });
    clickButton(el, 'twoFactorOff.button');
    await settle(fixture);
    expect(off.mock.turnOff).toHaveBeenCalledWith(20);
    expect(el.querySelector('app-two-factor-off')).toBeNull();
  });

  it('switches to the statistics tab and back, keeping it in the address', async () => {
    const { fixture, el, api, navigate } = await render();
    expect(el.querySelector('app-student-stats')).toBeNull();
    clickButton(el, 'students.tabs.stats');
    await settle(fixture);
    expect(el.querySelector('app-student-stats')).not.toBeNull();
    expect(api.studentStats).toHaveBeenCalledWith(20, undefined);
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { tab: 'stats', term: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    clickButton(el, 'students.tabs.stats');
    await settle(fixture);
    expect(navigate).toHaveBeenCalledTimes(1);
    clickButton(el, 'students.tabs.details');
    await settle(fixture);
    expect(el.querySelector('app-student-stats')).toBeNull();
    expect(navigate).toHaveBeenLastCalledWith([], {
      queryParams: { tab: null, term: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });

  it('opens on the statistics tab from the address', async () => {
    const { el } = await render(mockDialogs(), undefined, 'stats');
    expect(el.querySelector('app-student-stats')).not.toBeNull();
    expect(textOf(el)).toContain('studentStats.byClass');
  });

  it("shows the student, their classes of now in weekly order, and this term's absences", async () => {
    const { el, api } = await render();
    expect(api.get).toHaveBeenCalledWith(20);
    const text = textOf(el);
    expect(text).toContain('Eva Ruiz');
    expect(text).toContain('600 000 000');
    const classes = el.querySelector<HTMLElement>('[data-testid=classes]')!;
    const times = [...textOf(classes).matchAll(/(\d\d:\d\d)/g)].map((m) => m[1]);
    expect(times.indexOf('18:00')).toBeLessThan(times.indexOf('20:00'));
    // The term that ended is not here: a line sends to the History tab.
    expect(textOf(classes)).toContain('Autumn');
    expect(textOf(classes)).not.toContain('Summer');
    expect(classes.querySelectorAll('[data-testid=student-class]').length).toBe(6);
    expect(textOf(classes)).toContain('students.earlierTerms.one');
    // Only this term's notice; the one of the summer is in History.
    expect(el.querySelectorAll('[data-testid=absences] app-absence-list li').length).toBe(1);
  });

  it('shows their levels at a glance, first, also on a phone', async () => {
    const { el, api } = await render();
    expect(api.levels).toHaveBeenCalledWith(20);
    const levels = el.querySelector<HTMLElement>('app-student-levels')!;
    expect(levels.querySelectorAll('[data-testid=role-level]').length).toBe(3);
    expect(textOf(levels)).toMatch(/Lindy hop.*roles\.leader\s*Advanced/);
    expect(levels.className).toContain('max-lg:order-1');
    expect(el.querySelector('.page-main')!.firstElementChild).toBe(levels);
  });

  it('goes on without the levels when they cannot be loaded', async () => {
    const { el, notify } = await render(
      mockDialogs(),
      undefined,
      undefined,
      vi.fn().mockRejectedValue(new Error('x')),
    );
    expect(el.querySelector('[data-testid=student-levels]')).toBeNull();
    expect(textOf(el)).toContain('Eva Ruiz');
    expect(notify.error).not.toHaveBeenCalled();
  });

  it('keeps what is over on the History tab: levels gone through, earlier terms and their absences', async () => {
    const { fixture, el, navigate } = await render();
    clickButton(el, 'students.earlierTerms.one');
    await settle(fixture);
    expect(navigate).toHaveBeenLastCalledWith([], {
      queryParams: { tab: 'history', term: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    const history = el.querySelector<HTMLElement>('app-student-history')!;
    expect(el.querySelector('[data-testid=classes]')).toBeNull();
    expect(history.querySelectorAll('[data-testid=level-path]').length).toBe(3);
    const terms = [...history.querySelectorAll<HTMLElement>('[data-testid=past-term]')];
    expect(terms.length).toBe(1);
    expect(textOf(terms[0])).toContain('Summer');
    expect(terms[0].querySelectorAll('[data-testid=student-class]').length).toBe(1);
    expect(textOf(terms[0])).toContain('count.absences.one');
    expect(terms[0].querySelectorAll('app-absence-list li').length).toBe(1);
  });

  it('opens on the History tab from the address, and deletes an old enrolment from it', async () => {
    const { fixture, el, api } = await render(mockDialogs(true), undefined, 'history');
    const history = el.querySelector<HTMLElement>('app-student-history')!;
    clickButton(history, 'enrolments.deleteEnded');
    await settle(fixture);
    expect(api.unenrol).toHaveBeenCalledWith(44, { confirm: true });
  });

  it('gives the badges a tab of their own, only when the school has achievements on', async () => {
    const { el } = await render(mockDialogs(), undefined, 'badges');
    const tabs = (root: HTMLElement) =>
      [...root.querySelectorAll<HTMLElement>('[role=tab]')].map((t) => textOf(t).trim());
    expect(tabs(el)).toEqual([
      'students.tabs.details',
      'students.tabs.stats',
      'students.tabs.badges',
      'students.tabs.history',
    ]);
    expect(el.querySelector('app-student-badges')).not.toBeNull();
    TestBed.resetTestingModule();
    const off = await render(mockDialogs(), undefined, 'badges', myLevels(), false);
    expect(tabs(off.el)).toEqual([
      'students.tabs.details',
      'students.tabs.stats',
      'students.tabs.history',
    ]);
    // Without the tab, the address falls back to Details.
    expect(off.el.querySelector('app-student-badges')).toBeNull();
    expect(off.el.querySelector('[data-testid=classes]')).not.toBeNull();
  });

  it('marks a recovery as used for the student and undoes one', async () => {
    const { fixture, el, api } = await render(
      formDialogs({ used_on: '2026-12-12', note: 'Took the Tuesday class' }),
    );
    expect(textOf(el)).toContain('recoveries.tally');
    clickButton(el, 'recoveries.markUsed');
    await settle(fixture);
    expect(api.useRecovery).toHaveBeenCalledWith(20, {
      used_on: '2026-12-12',
      note: 'Took the Tuesday class',
    });
    expect(textOf(el)).toContain('students.recoveriesCount');
    clickButton(el, 'recoveries.undo');
    await settle(fixture);
    expect(api.undoRecovery).toHaveBeenCalledWith(70);
    expect(el.querySelectorAll('app-absence-list li').length).toBe(1); // the absences stay
  });

  it('edits the student', async () => {
    const { fixture, el, api } = await render(formDialogs({ name: 'Eva R.' }));
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(api.update).toHaveBeenCalledWith(20, { name: 'Eva R.' });
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('does not reload when editing is cancelled', async () => {
    const { fixture, api } = await render(formDialogs(undefined));
    await fixture.componentInstance.edit(eva);
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('sends the invitation again', async () => {
    const { fixture, el, api, notify } = await render();
    clickButton(el, 'students.resendInvite');
    fixture.detectChanges();
    // Pressed again while the first one is on its way.
    clickButton(el, 'students.resendInvite');
    await settle(fixture);
    expect(api.invite).toHaveBeenCalledExactlyOnceWith(20);
    expect(notify.sent).toHaveBeenCalledWith('students.inviteSent');
    api.invite.mockRejectedValue(new Error('smtp'));
    await fixture.componentInstance.invite(eva);
    expect(notify.error).toHaveBeenCalled();
  });

  it('enrols the student in a class', async () => {
    const dialogs = mockDialogs(true, undefined);
    const { fixture, el, notify, api } = await render(dialogs);
    clickButton(el, 'enrolments.add');
    await settle(fixture);
    expect(dialogs.mock.open).toHaveBeenCalledWith(EnrolDialogComponent, eva);
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    await fixture.componentInstance.enrol(eva);
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('changes the role and the price option of a class, going back if it fails', async () => {
    const { fixture, el, api, notify } = await render();
    const role = () => textOf(el.querySelector<HTMLElement>('[data-testid=role]')!).trim();
    choose(el, '[data-testid=role]', 'roles.follower');
    await settle(fixture);
    expect(api.changeRole).toHaveBeenCalledWith(43, 'follower');
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    expect(api.get).toHaveBeenCalledTimes(2);

    api.changeRole.mockRejectedValue(new Error('x'));
    choose(el, '[data-testid=role]', 'roles.both');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
    expect(role()).toBe('roles.leader');

    // A second change waits for the first instead of being dropped.
    let answer = (_: unknown) => {};
    api.changeRole.mockReturnValue(new Promise((done) => (answer = done)));
    choose(el, '[data-testid=role]', 'roles.follower');
    await settle(fixture);
    const waits = () =>
      [...el.querySelectorAll('app-student-classes button')].every((b) => b.matches(':disabled'));
    expect(waits()).toBe(true);
    answer(null);
    await settle(fixture);
    expect(waits()).toBe(false);

    // The other classes may be in a bundle now, so it asks again.
    const asked = api.get.mock.calls.length;
    await fixture.componentInstance.changePlan(eva.enrolments![0], 'month');
    expect(api.changePlan).toHaveBeenCalledWith(41, 'month');
    expect(api.get).toHaveBeenCalledTimes(asked + 1);
  });

  it('corrects the dates of a class', async () => {
    const { fixture, el, api } = await render(
      formDialogs({ starts_on: '2026-10-05', ends_on: '' }, undefined),
    );
    clickButton(el, 'enrolments.datesTitle');
    await settle(fixture);
    expect(api.changeDates).toHaveBeenCalledWith(43, {
      starts_on: '2026-10-05',
      ends_on: null,
    });
    expect(api.get).toHaveBeenCalledTimes(2);
    clickButton(el, 'enrolments.datesTitle');
    await settle(fixture);
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('marks a student as left after asking, and brings them back', async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce({ data: eva })
      .mockResolvedValue({ data: { ...eva, active: false } });
    const { fixture, el, api, notify } = await render(mockDialogs(false, true), load);
    clickButton(el, 'students.deactivate');
    await settle(fixture);
    expect(api.update).not.toHaveBeenCalled();
    clickButton(el, 'students.deactivate');
    await settle(fixture);
    // Nothing else, or it would undo what someone changed since the page was opened.
    expect(api.update).toHaveBeenCalledWith(20, { active: false });
    expect(notify.success).toHaveBeenCalledWith('students.deactivated');
    clickButton(el, 'students.reactivate');
    await settle(fixture);
    expect(api.update).toHaveBeenLastCalledWith(20, { active: true });
    expect(notify.success).toHaveBeenLastCalledWith('students.reactivated');
    api.update.mockRejectedValue(new Error('x'));
    await fixture.componentInstance.setActive(eva, true);
    expect(notify.error).toHaveBeenCalled();
  });

  it('moves the student to another class', async () => {
    const dialogs = mockDialogs(
      undefined,
      { emails: null },
      { emails: { sent: 1, mail_configured: true } },
      { emails: { sent: 0, mail_configured: false } },
    );
    const { fixture, el, api, notify } = await render(dialogs);
    clickButton(el, 'enrolments.move');
    await settle(fixture);
    expect(dialogs.mock.open).toHaveBeenCalledWith(MoveDialogComponent, {
      enrolment: expect.objectContaining({ id: 43 }),
      student: eva,
    });
    expect(api.get).toHaveBeenCalledTimes(1);
    clickButton(el, 'enrolments.move');
    await settle(fixture);
    expect(notify.success).toHaveBeenCalledWith('enrolments.moved');
    expect(api.get).toHaveBeenCalledTimes(2);
    clickButton(el, 'enrolments.move');
    await settle(fixture);
    expect(notify.success).toHaveBeenLastCalledWith('enrolments.movedTold');
    clickButton(el, 'enrolments.move');
    await settle(fixture);
    expect(notify.failed).toHaveBeenCalledWith('enrolments.movedMailOff');
  });

  it('removes an enrolment after asking', async () => {
    const { fixture, el, api, notify } = await render(mockDialogs(false, true, true));
    clickButton(el, 'enrolments.remove');
    await settle(fixture);
    expect(api.unenrol).not.toHaveBeenCalled();
    clickButton(el, 'enrolments.remove');
    await settle(fixture);
    expect(api.unenrol).toHaveBeenCalled();
    api.unenrol.mockRejectedValue(new Error('x'));
    await fixture.componentInstance.remove(eva.enrolments![0]);
    expect(notify.error).toHaveBeenCalled();
  });

  it('shows the dates of enrolments that do not cover the whole term', async () => {
    const { el } = await render();
    const text = textOf(el);
    expect(text).toContain('enrolments.fromDate');
    expect(text).toContain('enrolments.leftOn');
    expect(text).toContain('enrolments.untilDate');
  });

  it('says when a removed student keeps the classes already held', async () => {
    const { fixture, api, notify } = await render(mockDialogs(true));
    api.unenrol.mockResolvedValue({ data: enrolment(), ended: true });
    await fixture.componentInstance.remove(eva.enrolments![0]);
    expect(notify.success).toHaveBeenCalledWith('enrolments.endedToast');
  });

  it('asks more firmly before deleting a past enrolment', async () => {
    const dialogs = mockDialogs(false);
    const { fixture, api } = await render(dialogs);
    await fixture.componentInstance.remove(eva.enrolments!.find((e) => e.id === 46)!);
    expect(dialogs.mock.open).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ title: 'enrolments.deleteEndedConfirm' }),
      'sm',
    );
    expect(api.unenrol).not.toHaveBeenCalled();
  });

  it('deletes the data of a student who left, then goes back to the list', async () => {
    expect((await render()).el.querySelector('app-erase-person')).toBeNull();
    TestBed.resetTestingModule();

    const erase = mockService(ErasePersonService, { erase: UNUSED });
    TestBed.overrideProvider(ErasePersonService, { useValue: erase.mock });
    const load = vi.fn().mockResolvedValue({ data: { ...eva, active: false } });
    const { fixture, el } = await render(formDialogs({ current_password: 'secret' }), load);
    const back = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    expect(textOf(el)).toContain('erasePerson.help');
    clickButton(el, 'erasePerson.button');
    await settle(fixture);
    expect(erase.mock.erase).toHaveBeenCalledWith(20, 'secret');
    // Their page no longer exists.
    expect(back).toHaveBeenCalledWith('/manager/students');
  });

  it('reports a failed load', async () => {
    const { el } = await render(mockDialogs(), vi.fn().mockRejectedValue(new Error('x')));
    expect(textOf(el)).toContain('common.loadFailed');
  });

  it('says that a deleted student is no longer here', async () => {
    const { el } = await render(mockDialogs(), vi.fn().mockRejectedValue(notFoundError));
    expect(textOf(el)).toContain('common.notFound');
    expect(textOf(el)).not.toContain('common.tryAgain');
  });

  it('gives the day of the invitation in the time zone of the school', async () => {
    const late = { ...eva, invited_at: '2026-12-01T23:30:00Z' };
    const { fixture } = await render(mockDialogs(), vi.fn().mockResolvedValue({ data: late }));
    expect(fixture.componentInstance['invitedOn']()).toContain('2');
    expect(fixture.componentInstance['invitedOn']()).not.toContain('1');
  });

  it('shows a student without classes', async () => {
    const { el } = await render(mockDialogs(), vi.fn().mockResolvedValue({ data: student() }));
    expect(textOf(el)).toContain('Eva Ruiz');
  });

  it('goes through the partner in a class: opening them, leaving a role as it was, taking both out', async () => {
    const { fixture, api, notify } = await render();
    const page = fixture.componentInstance;
    const couples = TestBed.inject(CouplesService);
    const mine = {
      ...eva.enrolments![0],
      ends_on: null,
      partner: { couple_id: 5, user_id: 21, name: 'Iván' },
    };
    const edit = vi.spyOn(couples, 'edit').mockResolvedValueOnce(false).mockResolvedValue(true);
    await page.editPartner(mine);
    expect(notify.success).not.toHaveBeenCalled();
    await page.editPartner(mine);
    expect(edit).toHaveBeenCalledWith(mine, mine.class, eva.name);
    expect(notify.success).toHaveBeenCalledWith('common.saved');

    vi.spyOn(couples, 'changeRole').mockResolvedValue(false);
    const loads = api.get.mock.calls.length;
    notify.success.mockClear();
    await page.changeRole(mine, 'both');
    expect(notify.success).not.toHaveBeenCalled();

    const remove = vi.spyOn(couples, 'remove').mockResolvedValue(true);
    await page.remove(mine);
    expect(remove).toHaveBeenCalledWith(mine, eva.name);
    // Nothing to load again when the role stays as it was.
    expect(api.get).toHaveBeenCalledTimes(loads + 1);
  });

  it('loads the student again when a pause changes, so another tab does not bring it back', async () => {
    const { fixture, api } = await render();
    expect(api.get).toHaveBeenCalledTimes(1);
    fixture.debugElement
      .query(By.directive(StudentPausesComponent))
      .componentInstance.changed.emit();
    await settle(fixture);
    expect(api.get).toHaveBeenCalledTimes(2);
  });
});
