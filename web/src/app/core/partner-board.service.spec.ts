import { TestBed } from '@angular/core/testing';
import { boardInterested, boardPost, partnerBoard } from '../../testing/board.fixtures';
import { school, studentUser } from '../../testing/fixtures';
import { StandIns, mockService, provideTestApp } from '../../testing/providers';
import { BoardApiService } from './board-api.service';
import { PartnerBoardService } from './partner-board.service';
import { SessionService } from './session.service';

describe('PartnerBoardService', () => {
  function setUp(board: StandIns<BoardApiService>['board'], partner_board = true) {
    const api = mockService(BoardApiService, {
      board,
      interested: vi.fn().mockResolvedValue(undefined),
      answer: { data: boardPost() },
    });
    TestBed.configureTestingModule({ providers: [provideTestApp(), api.provider] });
    const session = TestBed.inject(SessionService);
    session.user.set(studentUser);
    session.school.set(school({ partner_board }));
    return { store: TestBed.inject(PartnerBoardService), api: api.mock, session };
  }

  it('counts who waits for an answer', async () => {
    const interested = [boardInterested(), boardInterested({ id: 31, status: 'accepted' })];
    const { store } = setUp(partnerBoard({ mine: [boardPost({ interested })] }));
    await store.refreshQuietly();
    expect(store.waiting().map((i) => i.id)).toEqual([30]);
    expect(store.loaded()).toBe(true);
  });

  it('asks nothing where the school has no board', async () => {
    const { store, api } = setUp(partnerBoard(), false);
    await store.refreshQuietly();
    expect(api.board).not.toHaveBeenCalled();
  });

  it('keeps the menu working when the board cannot be loaded', async () => {
    const { store } = setUp(vi.fn().mockRejectedValue(new Error('down')));
    await expect(store.refreshQuietly()).resolves.toBeUndefined();
    await expect(store.refresh()).rejects.toThrow('down');
    expect(store.loaded()).toBe(false);
  });

  it('looks again after a change, also when it was refused', async () => {
    const { store, api } = setUp(partnerBoard({ posts: [boardPost({ interest: 'pending' })] }));
    await store.interested(boardPost());
    expect(store.posts()[0].interest).toBe('pending');
    api.interested.mockRejectedValue(new Error('gone'));
    await expect(store.interested(boardPost())).rejects.toThrow('gone');
    expect(api.board).toHaveBeenCalledTimes(2);
  });

  it('drops an answer from before the last question', async () => {
    let late = (_: unknown) => {};
    const board = vi
      .fn()
      .mockReturnValueOnce(new Promise((resolve) => (late = resolve)))
      .mockResolvedValue(partnerBoard({ posts: [boardPost({ id: 2 })] }));
    const { store } = setUp(board);
    const first = store.refresh();
    await store.refresh();
    late(partnerBoard({ posts: [boardPost({ id: 1 })] }));
    await first;
    expect(store.posts().map((p) => p.id)).toEqual([2]);
  });
});
