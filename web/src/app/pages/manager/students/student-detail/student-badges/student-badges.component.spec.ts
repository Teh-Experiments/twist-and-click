import { TestBed } from '@angular/core/testing';
import { BadgesApiService } from '../../../../../core/badges-api.service';
import { SchoolBadge } from '../../../../../core/models/achievements.model';
import { board } from '../../../../../../testing/achievements.fixtures';
import {
  clickButton,
  formDialogs,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../../../testing/providers';
import { StudentBadgesComponent } from './student-badges.component';

describe('StudentBadgesComponent', () => {
  const BADGES: SchoolBadge[] = [
    {
      id: 3,
      name: 'Crew',
      description: null,
      icon: 'star',
      tone: 'sky',
      awards_count: 0,
      awards: [],
    },
  ];

  async function render(
    answer: StandIns<BadgesApiService>['ofStudent'] = board(),
    dialogs = mockDialogs(),
    badges = BADGES,
  ) {
    const api = mockService(BadgesApiService, {
      ofStudent: answer,
      list: {
        badges,
        figures: { enabled: true, students: 0, earned_lately: 0, on_a_run: 0 },
        icons: [],
        tones: [],
      },
      award: { awarded: 1 },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [StudentBadgesComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(StudentBadgesComponent);
    fixture.componentRef.setInput('studentId', 5);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
      dialogs: dialogs.mock,
    };
  }

  it('shows the student their badges as they see them, without pins', async () => {
    const { el, api } = await render();
    expect(api.ofStudent).toHaveBeenCalledWith(5);
    const text = textOf(el);
    expect(text).toContain('badges.total.other');
    expect(text).toContain('badges.run.other');
    expect(el.querySelectorAll('[data-testid=badge]').length).toBe(7);
    expect(el.querySelector('[data-testid=pin]')).toBeNull();
    expect(el.querySelector('[data-testid=hidden]')).toBeNull();
  });

  it('says when the student chose not to see them', async () => {
    const one = { current: 1, longest: 1, paused: false };
    const { el } = await render(board({ hidden: true, total: 1, run: one }));
    expect(el.querySelector('[data-testid=hidden]')).not.toBeNull();
    expect(textOf(el)).toContain('badges.total.one');
    expect(textOf(el)).toContain('badges.run.one');
  });

  it('shows nothing when achievements are off, and offers to try again after a failure', async () => {
    const off = await render({ enabled: false });
    expect(off.el.querySelector('[data-testid=student-badges]')).toBeNull();
    expect(textOf(off.el)).toBe('');

    TestBed.resetTestingModule();
    const { el, api, fixture } = await render(vi.fn().mockRejectedValue(new Error('down')));
    expect(el.querySelector('[data-testid=student-badges]')).toBeNull();
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(api.ofStudent).toHaveBeenCalledTimes(2);
  });

  it('hands the student one of the school badges and loads theirs again', async () => {
    const { fixture, el, api, notify, dialogs } = await render(
      board(),
      formDialogs({ badge_id: 3, note: '' }, undefined),
    );
    clickButton(el, 'badges.manage.give');
    await settle(fixture);
    expect(dialogs.open.mock.calls[0][1].fields[0].options).toEqual([
      { value: 3, label: 'Crew', icon: expect.any(String), tone: expect.any(String) },
    ]);
    expect(api.award).toHaveBeenCalledWith(3, { student_ids: [5], note: null });
    expect(notify.success).toHaveBeenCalledWith('badges.manage.given');
    expect(api.ofStudent).toHaveBeenCalledTimes(2);

    clickButton(el, 'badges.manage.give');
    await settle(fixture);
    expect(api.award).toHaveBeenCalledTimes(1);
  });

  it('says to make a badge first when the school has none, and reports a failure', async () => {
    const { fixture, el, api, notify, dialogs } = await render(board(), mockDialogs(), []);
    clickButton(el, 'badges.manage.give');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledWith(null, 'badges.manage.noneYet');
    expect(dialogs.open).not.toHaveBeenCalled();

    api.list.mockRejectedValue(new Error('down'));
    clickButton(el, 'badges.manage.give');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledTimes(2);
  });
});
