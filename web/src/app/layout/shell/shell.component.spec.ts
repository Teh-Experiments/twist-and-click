import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { SchoolClockService } from '../../core/school-clock.service';
import { NoticesService } from '../../core/notices.service';
import { BulletinBoardService } from '../../core/bulletin-board.service';
import { RecapsService } from '../../core/recaps.service';
import { SchoolEventsService } from '../../core/school-events.service';
import { StudentSpotsService } from '../../core/student-spots.service';
import { schoolEvent } from '../../../testing/events.fixtures';
import { school, availableSpot, manager, studentUser } from '../../../testing/fixtures';
import { boardInterested, boardPost } from '../../../testing/board.fixtures';
import { notes, recap } from '../../../testing/recaps.fixtures';
import { teacherUser } from '../../../testing/teacher.fixtures';
import { clickButton, provideTestApp, settle, textOf } from '../../../testing/providers';
import { InstallAppService } from '../../shared/install-app/install-app.service';
import { ShellComponent } from './shell.component';

@Component({ template: 'page' })
class Page {}

describe('ShellComponent', () => {
  let recapsStore: RecapsService;
  let board: BulletinBoardService;

  async function render(user = manager, url = '/') {
    TestBed.configureTestingModule({
      imports: [ShellComponent],
      providers: [
        provideTestApp(),
        provideRouter([{ path: '**', component: Page }]),
        { provide: StudentSpotsService, useValue: spots },
        { provide: SchoolEventsService, useValue: events },
        { provide: NoticesService, useValue: notices },
      ],
    });
    const session = TestBed.inject(SessionService);
    session.user.set(user);
    session.school.set(school({ name: 'Swing Lab' }));
    board = TestBed.inject(BulletinBoardService);
    vi.spyOn(board, 'refreshQuietly').mockResolvedValue();
    recapsStore = TestBed.inject(RecapsService);
    vi.spyOn(recapsStore, 'refreshQuietly').mockResolvedValue();
    const router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    const fixture = TestBed.createComponent(ShellComponent);
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, session, router };
  }

  const events = {
    refreshQuietly: vi.fn().mockResolvedValue(undefined),
    fresh: signal([schoolEvent()]),
  };

  const notices = {
    refreshQuietly: vi.fn().mockResolvedValue(undefined),
    fresh: signal([]),
  };

  const spots = {
    refreshQuietly: vi.fn().mockResolvedValue(undefined),
    available: vi.fn(() => [availableSpot(), availableSpot({ id: 102 })]),
  };

  beforeEach(() => vi.clearAllMocks());

  it("shows the manager's menu by group", async () => {
    const { el } = await render();
    const text = textOf(el);
    expect(text).toContain('Swing Lab');
    expect(text).toContain('nav.dashboard');
    expect(text).toContain('nav.setupGroup');
    expect(text).toContain('nav.settings');
    expect(text).toContain('AG');
    expect(spots.refreshQuietly).not.toHaveBeenCalled();
  });

  it('has the bell for everyone', async () => {
    const { el } = await render();
    expect(el.querySelector('[data-testid="notices-bell"]')).not.toBeNull();
    expect(notices.refreshQuietly).toHaveBeenCalledTimes(1);
    expect(board.refreshQuietly).not.toHaveBeenCalled();
  });

  it('catches up with what is new when they come back to the app', async () => {
    const { fixture, session } = await render(studentUser);
    const clock = TestBed.inject(SchoolClockService);
    clock.cameBack();
    await settle(fixture);
    expect(notices.refreshQuietly).toHaveBeenCalledTimes(2);
    expect(board.refreshQuietly).toHaveBeenCalledTimes(2);
    expect(spots.refreshQuietly).toHaveBeenCalledTimes(2);
    session.updateRequired.set(true);
    clock.cameBack();
    await settle(fixture);
    expect(notices.refreshQuietly).toHaveBeenCalledTimes(2);
  });

  it("shows the student's menu with the number of open spots", async () => {
    const { el } = await render(studentUser);
    const text = textOf(el);
    expect(text).toContain('nav.openSpots');
    expect(text).not.toContain('nav.settings');
    expect(text).toContain('2');
    expect(spots.refreshQuietly).toHaveBeenCalled();
    expect(events.refreshQuietly).toHaveBeenCalled();
    expect(el.querySelector('[data-testid="events-dot"]')).not.toBeNull();
  });

  it('shows Recaps with a dot, on More too, only where the school uses them', async () => {
    const { fixture, el, session } = await render(studentUser);
    expect(textOf(el)).not.toContain('nav.recaps');
    session.school.update((s) => ({ ...s!, recaps: true }));
    recapsStore.recaps.set([recap()]);
    await settle(fixture);
    expect(recapsStore.refreshQuietly).toHaveBeenCalled();
    expect(textOf(el)).toContain('nav.recaps');
    expect(el.querySelector('[data-testid="recaps-dot"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="more-dot"]')).not.toBeNull();
  });

  it('shows the bulletin board where the school has it, with a dot while someone waits for an answer', async () => {
    const { fixture, el, session } = await render(studentUser);
    const dot = () => el.querySelector('[data-testid="board-dot"]');
    expect(textOf(el)).not.toContain('nav.board');
    session.school.update((s) => ({ ...s!, bulletin_board: true }));
    await settle(fixture);
    expect(board.refreshQuietly).toHaveBeenCalled();
    expect(textOf(el)).toContain('nav.board');
    expect(dot()).toBeNull();
    board.mine.set([boardPost({ interested: [boardInterested()] })]);
    fixture.detectChanges();
    expect(dot()).not.toBeNull();
    // Once in the menu and once on More.
    expect(textOf(el).match(/board\.waiting\.one/g)).toHaveLength(2);
  });

  it('shows Recaps in a school without videos once there are notes', async () => {
    const { fixture, el } = await render(studentUser);
    recapsStore.recaps.set([notes()]);
    await settle(fixture);
    expect(textOf(el)).toContain('nav.recaps');
    expect(el.querySelector('[data-testid="recaps-dot"]')).not.toBeNull();
  });

  it('puts the dot on More for a new recap or event, until both are seen', async () => {
    const { fixture, el, session } = await render(studentUser);
    const dot = () => el.querySelector('[data-testid="more-dot"]');
    // Events is not a tab on a student's phone.
    expect(dot()).not.toBeNull();
    events.fresh.set([]);
    fixture.detectChanges();
    expect(dot()).toBeNull();
    session.school.update((s) => ({ ...s!, recaps: true }));
    recapsStore.recaps.set([recap()]);
    fixture.detectChanges();
    expect(dot()).not.toBeNull();
    recapsStore.seenAt.set('2027-01-01T00:00:00Z');
    fixture.detectChanges();
    expect(dot()).toBeNull();
    events.fresh.set([schoolEvent()]);
  });

  it('puts Absences and My profile under More on a student phone', async () => {
    const { fixture, el } = await render(studentUser, '/profile');
    fixture.detectChanges();
    const more = el.querySelector<HTMLElement>('[data-testid="more-tab"]')!;
    expect(more.className).toContain('!bg-bar-active');
  });

  it('installs the app from More, on a phone', async () => {
    const browser = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Linux; Android 16');
    const { fixture, el } = await render(studentUser);
    const install = vi.spyOn(TestBed.inject(InstallAppService), 'install').mockResolvedValue();
    el.querySelector<HTMLElement>('[data-testid="more-tab"]')!.click();
    await settle(fixture);
    clickButton(document.querySelector('hlm-sheet-content')!, 'installApp.action');
    await settle(fixture);
    expect(install).toHaveBeenCalled();
    browser.mockRestore();
  });

  it("shows the teacher's home and calendar only", async () => {
    const { el } = await render(teacherUser, '/teacher');
    const text = textOf(el);
    expect(text).toContain('nav.home');
    expect(text).toContain('nav.calendar');
    expect(text).not.toContain('nav.students');
    expect(text).not.toContain('nav.openSpots');
    expect(el.querySelector('[data-testid="more-tab"]')).toBeNull();
    expect(spots.refreshQuietly).not.toHaveBeenCalled();
    expect(text).toContain('nav.events');
    expect(events.refreshQuietly).toHaveBeenCalled();
  });

  it('does not ask for spots while the database needs updating', async () => {
    const { el, session, fixture } = await render(studentUser);
    spots.refreshQuietly.mockClear();
    session.updateRequired.set(true);
    await settle(fixture);
    expect(spots.refreshQuietly).not.toHaveBeenCalled();
    expect(el.querySelector('app-update-panel')).not.toBeNull();
    expect(el.querySelector('router-outlet')).toBeNull();
  });

  it('marks the More tab on pages that are not in the bottom bar', async () => {
    const shell = (f: { componentInstance: ShellComponent }) =>
      f.componentInstance as unknown as { onMorePage(): boolean };
    const { fixture, router } = await render(manager, '/manager');
    expect(shell(fixture).onMorePage()).toBe(false);
    await router.navigateByUrl('/manager/settings');
    expect(shell(fixture).onMorePage()).toBe(true);
  });

  it("marks the manager's More tab on My profile", async () => {
    const { fixture, el } = await render(manager, '/profile');
    fixture.detectChanges();
    const more = el.querySelector<HTMLElement>('[data-testid="more-tab"]')!;
    expect(more.className).toContain('!bg-bar-active');
    expect(textOf(more)).toBe('nav.more');
  });

  it('skips to the content without leaving the page', async () => {
    const { el, router } = await render(manager, '/manager');
    document.body.append(el);
    const skip = el.querySelector<HTMLElement>('a[href="#main"]')!;
    skip.focus();
    skip.click();
    expect(document.activeElement?.id).toBe('main');
    expect(router.url).toBe('/manager');
    el.remove();
  });

  it('names every tab of the bottom bar, not only the current one', async () => {
    const { el } = await render(studentUser, '/student');
    const tabs = [...el.querySelectorAll<HTMLElement>('[data-testid="tab"]')];
    expect(tabs).toHaveLength(4);
    // The names are visible; the only hidden words say what a number or a dot is.
    const hidden = [...el.querySelectorAll<HTMLElement>('[data-testid="tab"] .sr-only')];
    expect(hidden.map((h) => textOf(h).trim())).toEqual(['count.openSpots.other']);
    expect(textOf(el.querySelector('aside')!)).toContain('count.openSpots.other');
    expect(tabs.map((t) => textOf(t))).toContain('nav.classesShort');
    expect(tabs.map((t) => textOf(t))).toContain('nav.progressShort');
    expect(el.querySelector('[data-testid="more-tab"]')).not.toBeNull();
    expect(tabs.map((t) => textOf(t))).toContain('2count.openSpots.othernav.spotsShort');
    expect(tabs[0].getAttribute('aria-current')).toBe('page');
  });

  it('keeps the section the user came from selected on a class page', async () => {
    const { fixture, el, router } = await render(manager, '/manager');
    const current = () =>
      [...el.querySelectorAll('aside [aria-current=page]')].map((a) => a.textContent!.trim());
    await router.navigateByUrl('/manager/sessions/51');
    await settle(fixture);
    expect(current()).toEqual(['nav.dashboard']);
    await router.navigateByUrl('/manager/calendar');
    await settle(fixture);
    expect(current()).toEqual(['nav.calendar']);
    await router.navigateByUrl('/manager/sessions/52');
    await settle(fixture);
    expect(current()).toEqual(['nav.calendar']);
  });

  it('selects the calendar for a class page opened directly', async () => {
    const { el } = await render(manager, '/manager/sessions/51');
    const current = [...el.querySelectorAll('aside [aria-current=page]')].map((a) =>
      a.textContent!.trim(),
    );
    expect(current).toEqual(['nav.calendar']);
  });

  it("opens the user's menu from their name", async () => {
    const { fixture, el } = await render();
    el.querySelector<HTMLElement>('aside > div:last-child button')!.click();
    await settle(fixture);
    expect(document.querySelector('app-user-menu')).not.toBeNull();
  });

  it('copes with a user without a name', async () => {
    const { el } = await render({ ...manager, name: '' });
    expect(textOf(el)).toContain('nav.dashboard');
  });
});
