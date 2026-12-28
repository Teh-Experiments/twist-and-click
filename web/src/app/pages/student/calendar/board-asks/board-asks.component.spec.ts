import { TestBed } from '@angular/core/testing';
import { boardInterested, boardPost } from '../../../../../testing/board.fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { BulletinBoardService } from '../../../../core/bulletin-board.service';
import { BoardAsksComponent } from './board-asks.component';

describe('BoardAsksComponent', () => {
  function render(loaded: boolean) {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const board = TestBed.inject(BulletinBoardService);
    const refresh = vi.spyOn(board, 'refreshQuietly').mockResolvedValue();
    board.loaded.set(loaded);
    const fixture = TestBed.createComponent(BoardAsksComponent);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, board, refresh };
  }

  it('leads to the board while someone waits for an answer', () => {
    const { fixture, el, board } = render(false);
    expect(textOf(el).trim()).toBe('');
    board.mine.set([boardPost({ interested: [boardInterested()] })]);
    fixture.detectChanges();
    expect(textOf(el)).toContain('board.waiting.one');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/student/board');
  });

  it('looks again when they come back to Home, and leaves the first time to the menu', () => {
    expect(render(false).refresh).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    expect(render(true).refresh).toHaveBeenCalled();
  });
});
