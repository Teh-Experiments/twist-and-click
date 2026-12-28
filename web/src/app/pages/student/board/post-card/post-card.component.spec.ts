import { TestBed } from '@angular/core/testing';
import { boardPost } from '../../../../../testing/board.fixtures';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../testing/providers';
import { BoardPost } from '../../../../core/models/board.model';
import { BulletinBoardService } from '../../../../core/bulletin-board.service';
import { PostCardComponent } from './post-card.component';

describe('PostCardComponent', () => {
  function render(over: Partial<BoardPost> = {}, sure = true) {
    const board = mockService(BulletinBoardService, {
      interested: vi.fn().mockResolvedValue(undefined),
      notInterested: vi.fn().mockResolvedValue(undefined),
    });
    const dialogs = mockDialogs(sure);
    const notify = mockNotify();
    TestBed.configureTestingModule({
      providers: [provideTestApp(), board.provider, dialogs.provider, notify.provider],
    });
    const fixture = TestBed.createComponent(PostCardComponent);
    const post = boardPost(over);
    fixture.componentRef.setInput('post', post);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, post, board: board.mock, notify: notify.mock };
  }

  it('says they are interested, once they know their name is given', async () => {
    const { fixture, el, post, board, notify } = render();
    expect(textOf(el)).toContain('Marta');
    clickButton(el, 'board.interested');
    await settle(fixture);
    expect(board.interested).toHaveBeenCalledWith(post);
    expect(notify.success).toHaveBeenCalledWith('board.told', { name: 'Marta' });
  });

  it('tells nobody when they think twice', async () => {
    const { fixture, el, board } = render({}, false);
    clickButton(el, 'board.interested');
    await settle(fixture);
    expect(board.interested).not.toHaveBeenCalled();
  });

  it('says nothing was sent when it was refused', async () => {
    const { fixture, el, board, notify } = render();
    board.interested.mockRejectedValue(new Error('gone'));
    clickButton(el, 'board.interested');
    await settle(fixture);
    expect(notify.success).not.toHaveBeenCalled();
    expect(notify.error).toHaveBeenCalled();
  });

  it('can be taken back while it waits for the answer', async () => {
    const { fixture, el, post, board } = render({ interest: 'pending' });
    expect(textOf(el)).toContain('board.status.pending');
    clickButton(el, 'board.takeBack');
    await settle(fixture);
    expect(board.notInterested).toHaveBeenCalledWith(post);
  });

  it.each(['accepted', 'declined'] as const)('shows an answer: %s', (interest) => {
    const { el } = render({ interest });
    expect(textOf(el)).toContain('board.status.' + interest);
    expect(el.querySelector('button')).toBeNull();
  });
});
