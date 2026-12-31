import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { BadgeBoard } from '../../../core/models/achievements.model';
import { board, mockBadges } from '../../../../testing/achievements.fixtures';
import { StudentApiService } from '../../../core/student-api.service';
import { myLevels, progress, progressSummary } from '../../../../testing/progress.fixtures';
import {
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  formDialogs,
  mockDialogs,
} from '../../../../testing/providers';
import { StudentProgressComponent } from './student-progress.component';
import { REMOVED } from '../../../shared/dialog-action.utils';
import { TermCardDialogComponent } from '../term-card/term-card-dialog.component';

function route(fragment: string | null, period: string | null) {
  const queryParamMap = convertToParamMap({ period });
  return { snapshot: { fragment, queryParamMap }, queryParamMap: of(queryParamMap) };
}

describe('StudentProgressComponent', () => {
  async function render(
    load = vi.fn().mockResolvedValue(progress()),
    badgeBoard: BadgeBoard | null = null,
    fragment: string | null = null,
    period: string | null = null,
  ) {
    const api = mockService(StudentApiService, {
      progress: load,
      levels: vi.fn().mockResolvedValue(myLevels()),
    });
    const notify = mockNotify();
    const badges = mockBadges(badgeBoard);
    TestBed.configureTestingModule({
      imports: [StudentProgressComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        badges.provider,
        { provide: ActivatedRoute, useValue: route(fragment, period) },
      ],
    });
    const fixture = TestBed.createComponent(StudentProgressComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
      badges: badges.mock,
    };
  }

  it('adds the run and the badges when the school has achievements on', async () => {
    const { el, badges } = await render(undefined, board());
    expect(badges.load).toHaveBeenCalled();

    // The run is not about the period: it is among the bests, now and the longest.
    const bests = [...el.querySelectorAll<HTMLElement>('[data-testid=best]')].map((b) => textOf(b));
    expect(bests).toContain('progress.bests.runcount.weeks.other');
    expect(bests).toContain('progress.bests.longestRuncount.weeks.other');
    expect(textOf(el.querySelector<HTMLElement>('[data-testid=period-panel]')!)).not.toContain(
      'count.weeks',
    );

    const section = el.querySelector<HTMLElement>('[data-testid=badges]')!;
    expect(section.id).toBe('badges');
    expect(textOf(section.querySelector('h3')!)).toContain('badges.total.other');
    expect(section.querySelector('app-badge-wall')!.className).toContain('xl:columns-2');
    section.querySelector<HTMLElement>('[data-testid=pin]')!.click();
    expect(badges.togglePin).toHaveBeenCalledWith('school:7');
  });

  it('leaves the run out of the bests before the first week', async () => {
    const { el } = await render(
      undefined,
      board({ run: { current: 3, longest: 0, paused: true }, total: 1 }),
    );
    expect(textOf(el)).not.toContain('progress.bests.longestRun');
    expect(textOf(el)).not.toContain('progress.bests.run');
    expect(textOf(el.querySelector<HTMLElement>('[data-testid=badges] h3')!)).toContain(
      'badges.total.one',
    );
  });

  it('says a paused run is paused', async () => {
    const { el } = await render(
      undefined,
      board({ run: { current: 3, longest: 5, paused: true } }),
    );
    const bests = [...el.querySelectorAll<HTMLElement>('[data-testid=best]')].map((b) => textOf(b));
    expect(bests).toContain('progress.bests.runcount.weeks.otherprogress.bests.paused');
  });

  it('goes to the badges when opened from the home or the profile', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    await render(undefined, board(), 'badges');
    expect(scroll).toHaveBeenCalled();
  });

  it('shows no badges when achievements are off or hidden', async () => {
    const { el } = await render();
    expect(el.querySelector('[data-testid=badges]')).toBeNull();
    expect(textOf(el)).not.toContain('progress.bests.run');
  });

  it('opens on this term: the ring, the figures and every section', async () => {
    const { el, api } = await render();
    expect(api.progress).toHaveBeenCalledWith('term');

    const hero = textOf(el.querySelector<HTMLElement>('[data-testid=hero]')!);
    expect(hero).toContain('3progress.of');
    expect(hero).toContain('progress.ringTerm');
    expect(hero).toContain('progress.hoursDanced');
    expect(el.querySelector('[data-testid=extras]')).not.toBe(null);
    expect(el.querySelector('[role=meter]')!.getAttribute('aria-valuemax')).toBe('4');

    const figures = [...el.querySelectorAll<HTMLElement>('[data-testid=figures] > div')].map((f) =>
      textOf(f),
    );
    expect(figures).toEqual([
      'progress.danced5',
      'progress.time5 h',
      'progress.spots1',
      'progress.notices0',
    ]);

    expect(el.querySelector('app-activity-grid')).not.toBe(null);
    expect(el.querySelector('app-weekly-bars')).not.toBe(null);
    // Which colour is which style, beside the calendar and the bars.
    expect(
      [...el.querySelectorAll<HTMLElement>('[data-testid=style-key]')].map((k) => textOf(k)),
    ).toEqual(['Lindy hop', 'Balboa', 'progress.legend.recovery']);
    expect(el.querySelectorAll('[data-testid=style-row]').length).toBe(2);
    // "My levels": a tile per style.
    expect(el.querySelectorAll('[data-testid=style-levels]').length).toBe(2);
    expect(el.querySelectorAll('[data-testid=best]').length).toBe(4);
    expect(textOf(el)).toContain('progress.how');
  });

  it('keeps what changes with the period in the dark panel, and the rest under "their journey"', async () => {
    const { el } = await render(undefined, board());
    const panel = el.querySelector<HTMLElement>('[data-testid=period-panel]')!;
    const always = el.querySelector<HTMLElement>('[data-testid=always]')!;

    // In the panel: the switch, the ring, the figures, what they danced and the term before.
    for (const part of [
      '[aria-pressed]',
      '[data-testid=hero]',
      '[data-testid=figures]',
      'app-style-mix',
      '[data-testid=compare]',
    ]) {
      expect(panel.querySelector(part), part).not.toBe(null);
    }
    // After the heading: the last weeks, the levels, the bests and the badges.
    expect(textOf(always)).toMatch(/progress.always\s*progress.alwaysHelp/);
    for (const part of [
      'app-activity-grid',
      'app-weekly-bars',
      'app-my-levels',
      'app-personal-bests',
      '[data-testid=badges]',
    ]) {
      const found = el.querySelector(part)!;
      expect(panel.contains(found), part).toBe(false);
      expect(
        always.compareDocumentPosition(found) & Node.DOCUMENT_POSITION_FOLLOWING,
        part,
      ).toBeTruthy();
    }
  });

  it('compares the term with the one before', async () => {
    const { el } = await render();
    const rows = [...el.querySelectorAll('[data-testid=compare] tbody tr')].map((r) =>
      textOf(r as HTMLElement).trim(),
    );
    expect(textOf(el.querySelector<HTMLElement>('[data-testid=compare] thead')!)).toMatch(
      /January\s*December/,
    );
    expect(rows).toEqual([
      'progress.danced 5 5',
      'progress.ofYours 75% 80%',
      'progress.time 5 h 5 h',
    ]);
  });

  it('opens on the period it was left at', async () => {
    const { api } = await render(undefined, null, null, 'all');
    expect(api.progress).toHaveBeenLastCalledWith('all');
  });

  it('switches to this year and to all time', async () => {
    const load = vi
      .fn()
      .mockResolvedValueOnce(progress())
      .mockResolvedValueOnce(
        progress({
          period: 'year',
          previous: null,
          summary: progressSummary({ spots: 0, recoveries: 0 }),
        }),
      )
      .mockResolvedValue(progress({ period: 'all', previous: null, term: null }));
    const { el, api, fixture } = await render(load);

    clickButton(el, 'progress.periods.year');
    await settle(fixture);
    expect(api.progress).toHaveBeenLastCalledWith('year');
    expect(textOf(el)).toContain('progress.ring.year');
    expect(el.querySelector('[data-testid=compare]')).toBe(null);
    expect(el.querySelector('[data-testid=extras]')).toBe(null);
    expect(
      [...el.querySelectorAll('[aria-pressed=true]')].map((b) => b.textContent!.trim()),
    ).toContain('progress.periods.year');

    clickButton(el, 'progress.periods.all');
    await settle(fixture);
    expect(textOf(el)).toContain('progress.ring.all');
  });

  it('names the term even where the school has none running', async () => {
    const { el } = await render(vi.fn().mockResolvedValue(progress({ term: null })));
    expect(textOf(el)).toContain('progress.ring.term');
  });

  it('greets a student who has not danced yet', async () => {
    const { el } = await render(
      vi.fn().mockResolvedValue(
        progress({
          summary: progressSummary({
            held: 0,
            own_danced: 0,
            attendance: null,
            danced: 0,
            minutes: 0,
            spots: 0,
            recoveries: 0,
            late: 0,
          }),
          previous: null,
          disciplines: [],
          activity: { from: '2026-12-28', to: '2027-01-18', days: [], holidays: [] },
          bests: { since: null, danced: 0, minutes: 0, busiest_week: null, best_term: null },
        }),
      ),
    );
    expect(textOf(el)).toContain('progress.empty');
    expect(el.querySelector('[data-testid=figures]')).toBe(null);
    expect(el.querySelector('[data-testid=always]')).toBe(null);
  });

  it('hides the sections that have nothing to show', async () => {
    const { el } = await render(
      vi.fn().mockResolvedValue(progress({ disciplines: [], previous: null })),
    );
    expect(el.querySelector('app-style-mix')).toBe(null);
    expect(el.querySelector('[data-testid=figures]')).not.toBe(null);
  });

  it('offers to try again when the page cannot be loaded', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue(progress());
    const { el, fixture } = await render(load);
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('progress.always');
  });

  it('shows the period chosen last, however late another arrives', async () => {
    const answers = new Map<string, (v: unknown) => void>();
    const load = vi.fn((p: string) => new Promise((r) => answers.set(p, r)));
    const { el, fixture } = await render(load as never);
    clickButton(el, 'progress.periods.year');
    await settle(fixture);
    clickButton(el, 'progress.periods.all');
    await settle(fixture);
    answers.get('all')!(progress({ period: 'all' }));
    answers.get('year')!(progress({ period: 'year' }));
    await settle(fixture);
    expect(textOf(el)).toContain('progress.ring.all');
  });
});

/** The student's own goal for the term, and their term as a picture. */
describe('StudentProgressComponent: goal and term card', () => {
  const goal = (classes: number | null, danced = 3, reached = false) => ({
    classes,
    planned: 12,
    danced,
    reached,
  });

  async function render(
    dialogs: ReturnType<typeof mockDialogs>,
    data = progress({ goal: goal(null) }),
  ) {
    const api = mockService(StudentApiService, {
      progress: vi.fn().mockResolvedValue(data),
      setGoal: { classes: 10 },
      challenges: { data: [] },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [StudentProgressComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        dialogs.provider,
        mockBadges(null).provider,
      ],
    });
    const fixture = TestBed.createComponent(StudentProgressComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, notify: notify.mock, dialogs: dialogs.mock };
  }

  it('sets a goal, suggesting the number of their classes', async () => {
    const { fixture, el, api, notify, dialogs } = await render(formDialogs({ classes: '10' }));
    const button = el.querySelector<HTMLElement>('[data-testid=goal]')!;
    expect(textOf(button)).toContain('goal.set');
    button.click();
    await settle(fixture);
    const form = dialogs.open.mock.calls[0][1];
    expect(form.value).toEqual({ classes: 12 });
    expect(form.remove).toBeUndefined();
    expect(form.fields[0].hint).toBe('goal.hint.other');
    expect(api.setGoal).toHaveBeenCalledWith(1, 10);
    expect(notify.success).toHaveBeenCalledWith('goal.saved');
    expect(api.progress).toHaveBeenCalledTimes(2);
  });

  it('follows the goal in the ring, and removes it', async () => {
    const { fixture, el, api, notify } = await render(
      mockDialogs(undefined, REMOVED, REMOVED),
      progress({ goal: goal(20, 21, true) }),
    );
    const hero = textOf(el.querySelector<HTMLElement>('[data-testid=hero]')!);
    expect(hero).toContain('21');
    expect(hero).toContain('goal.ring');
    expect(textOf(el.querySelector<HTMLElement>('[data-testid=goal]')!)).toContain('goal.reached');

    // Closed without a change: nothing happens.
    el.querySelector<HTMLElement>('[data-testid=goal]')!.click();
    await settle(fixture);
    expect(api.setGoal).not.toHaveBeenCalled();

    el.querySelector<HTMLElement>('[data-testid=goal]')!.click();
    await settle(fixture);
    expect(api.setGoal).toHaveBeenCalledWith(1, null);
    expect(notify.success).toHaveBeenCalledWith('goal.removed');

    // The window says what went wrong, and stays open.
    api.setGoal.mockRejectedValueOnce(new Error('x'));
    el.querySelector<HTMLElement>('[data-testid=goal]')!.click();
    await settle(fixture);
    expect(notify.success).toHaveBeenCalledTimes(1);
  });

  it('says "change" for a goal not reached yet, and opens the term card', async () => {
    const { el, dialogs } = await render(mockDialogs(), progress({ goal: goal(20) }));
    expect(textOf(el.querySelector<HTMLElement>('[data-testid=goal]')!)).toContain('goal.change');
    clickButton(el, 'wrapUp.make');
    expect(dialogs.open).toHaveBeenCalledWith(TermCardDialogComponent, { termId: 1 });
  });
});
