import { TestBed } from '@angular/core/testing';
import {
  boardContact,
  boardPost,
  bulletinBoard,
  practicePost,
} from '../../../../testing/board.fixtures';
import { school, studentUser } from '../../../../testing/fixtures';
import {
  choose,
  clickButton,
  mockDialogs,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { BoardApiService } from '../../../core/board-api.service';
import { BulletinBoardService } from '../../../core/bulletin-board.service';
import { BulletinBoard } from '../../../core/models/board.model';
import { SessionService } from '../../../core/session.service';
import { PostDialogComponent } from './post-dialog/post-dialog.component';
import { StudentBoardComponent } from './student-board.component';

describe('StudentBoardComponent', () => {
  async function render(board: Partial<BulletinBoard> | Error = {}, bulletin_board = true) {
    const answer = vi.fn();
    if (board instanceof Error) answer.mockRejectedValueOnce(board);
    answer.mockResolvedValue(bulletinBoard(board instanceof Error ? {} : board));
    const api = mockService(BoardApiService, { board: answer });
    const dialogs = mockDialogs(undefined);
    TestBed.configureTestingModule({
      providers: [provideTestApp(), api.provider, dialogs.provider],
    });
    const session = TestBed.inject(SessionService);
    session.user.set(studentUser);
    session.school.set(school({ bulletin_board }));
    const fixture = TestBed.createComponent(StudentBoardComponent);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, dialogs: dialogs.mock };
  }
  const posts = (el: HTMLElement, kind: string) =>
    el.querySelectorAll(`[data-testid="posts-${kind}"] app-post-card`).length;

  it('keeps those who look for a class apart from those who practise, and filters by style', async () => {
    const balboa = { id: 9, name: 'Balboa', colour: null };
    const { fixture, el } = await render({
      posts: [boardPost(), practicePost(), practicePost({ id: 62, discipline: balboa })],
    });
    expect([posts(el, 'class'), posts(el, 'practice')]).toEqual([1, 2]);
    choose(el, 'app-select', 'Balboa');
    await settle(fixture);
    expect([posts(el, 'class'), posts(el, 'practice')]).toEqual([0, 1]);
  });

  it('filters by kind, until the board has only one', async () => {
    const balboa = { id: 9, name: 'Balboa', colour: null };
    const { fixture, el } = await render({
      posts: [boardPost(), practicePost(), practicePost({ id: 62, discipline: balboa })],
    });
    const chips = () => el.querySelector<HTMLElement>('app-chips')!;
    clickButton(chips(), 'board.practicePosts');
    await settle(fixture);
    expect([posts(el, 'class'), posts(el, 'practice')]).toEqual([0, 2]);

    clickButton(chips(), 'board.classPosts');
    choose(el, 'app-select', 'Balboa');
    await settle(fixture);
    expect([posts(el, 'class'), posts(el, 'practice')]).toEqual([0, 0]);
    expect(textOf(el)).toContain('board.noneMatch');
    expect(textOf(el)).not.toContain('board.noneHelp');

    TestBed.inject(BulletinBoardService).posts.set([practicePost()]);
    await settle(fixture);
    expect(chips()).toBeNull();
    expect(posts(el, 'practice')).toBe(1);
  });

  it('gives the address of who said yes, and what is left to do for a class', async () => {
    const { el } = await render({
      contacts: [boardContact(), boardContact({ id: 41, kind: 'class' })],
    });
    expect(el.querySelector('a[href="mailto:leo@example.com"]')).not.toBeNull();
    expect(textOf(el).match(/board\.enrolHelp/g)).toHaveLength(1);
  });

  it('shows their own posts apart and opens the form for a new one', async () => {
    const { el, dialogs } = await render({ mine: [boardPost()] });
    expect(el.querySelectorAll('app-own-post')).toHaveLength(1);
    expect(textOf(el)).toContain('board.none');
    expect(textOf(el)).not.toContain('board.noneHelp');
    clickButton(el, 'board.new');
    expect(dialogs.open).toHaveBeenCalledWith(PostDialogComponent, {});
  });

  it('tries again when it could not be loaded', async () => {
    const { fixture, el } = await render(new Error('down'));
    expect(textOf(el)).not.toContain('board.none');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('board.noneHelp');
  });

  it('offers to load it again when it could not be after a change of theirs', async () => {
    const { fixture, el } = await render();
    TestBed.inject(BulletinBoardService).outdated.set(true);
    await settle(fixture);
    clickButton(el, 'common.tryAgain');
    // Not still there to be pressed again while it loads.
    fixture.detectChanges();
    expect(textOf(el)).not.toContain('common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('board.noneHelp');
    expect(textOf(el)).not.toContain('common.tryAgain');
  });

  it('says so where the school has it off', async () => {
    const { el, api } = await render({}, false);
    expect(textOf(el)).toContain('board.off');
    expect(textOf(el)).not.toContain('board.new');
    expect(api.board).not.toHaveBeenCalled();
  });
});
