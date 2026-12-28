import { TestBed } from '@angular/core/testing';
import { boardInterested, boardPost } from '../../../../../testing/board.fixtures';
import { studentUser } from '../../../../../testing/fixtures';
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
import { SessionService } from '../../../../core/session.service';
import { OwnPostComponent } from './own-post.component';

describe('OwnPostComponent', () => {
  function render(over: Partial<BoardPost> = {}, sure = true) {
    const board = mockService(BulletinBoardService, {
      answer: vi.fn().mockResolvedValue(undefined),
      takeDown: vi.fn().mockResolvedValue(undefined),
    });
    const dialogs = mockDialogs(sure);
    const notify = mockNotify();
    TestBed.configureTestingModule({
      providers: [provideTestApp(), board.provider, dialogs.provider, notify.provider],
    });
    TestBed.inject(SessionService).user.set(studentUser);
    const fixture = TestBed.createComponent(OwnPostComponent);
    const post = boardPost(over);
    fixture.componentRef.setInput('post', post);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, post, board: board.mock, notify: notify.mock };
  }

  it('gives the address only with a yes', async () => {
    const { fixture, el, board, notify } = render({ interested: [boardInterested()] });
    expect(textOf(el)).toContain('board.asksHelp');
    clickButton(el, 'board.yes');
    await settle(fixture);
    expect(board.answer).toHaveBeenCalledWith(30, true);
    expect(notify.success).toHaveBeenCalledWith('board.saidYes', { name: 'Iván Sanz' });
  });

  it('takes a no', async () => {
    const { fixture, el, board, notify } = render({ interested: [boardInterested()] });
    clickButton(el, 'board.no');
    await settle(fixture);
    expect(board.answer).toHaveBeenCalledWith(30, false);
    expect(notify.success).toHaveBeenCalledWith('board.saidNo', { name: 'Iván Sanz' });
  });

  it('says why when the answer did not go through', async () => {
    const { fixture, el, board, notify } = render({ interested: [boardInterested()] });
    board.answer.mockRejectedValue(new Error('gone'));
    clickButton(el, 'board.yes');
    await settle(fixture);
    expect(notify.success).not.toHaveBeenCalled();
    expect(notify.error).toHaveBeenCalled();
  });

  it('remembers who has the address, and says when there is nobody', () => {
    const { fixture, el } = render({ interested: [boardInterested({ status: 'accepted' })] });
    expect(el.querySelector('[data-testid="shared-with"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="interested"]')).toBeNull();
    fixture.componentRef.setInput('post', boardPost({ kind: 'practice' }));
    fixture.detectChanges();
    expect(textOf(el)).toContain('board.nobodyYet');
  });

  it('is taken down only when sure', async () => {
    const { fixture, el, post, board } = render();
    clickButton(el, 'board.takeDown');
    await settle(fixture);
    expect(board.takeDown).toHaveBeenCalledWith(post);
  });

  it('stays up when not', async () => {
    const { fixture, el, board } = render({}, false);
    clickButton(el, 'board.takeDown');
    await settle(fixture);
    expect(board.takeDown).not.toHaveBeenCalled();
  });
});
