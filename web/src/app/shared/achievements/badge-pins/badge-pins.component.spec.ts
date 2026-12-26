import { TestBed } from '@angular/core/testing';
import { board } from '../../../../testing/achievements.fixtures';
import { provideTestApp, textOf } from '../../../../testing/providers';
import { BadgeBoard } from '../../../core/models/achievements.model';
import { BadgePinsComponent } from './badge-pins.component';

describe('BadgePinsComponent', () => {
  function render(data: BadgeBoard) {
    TestBed.configureTestingModule({
      imports: [BadgePinsComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(BadgePinsComponent);
    fixture.componentRef.setInput('board', data);
    const unpinned: string[] = [];
    fixture.componentInstance.unpin.subscribe((ref) => unpinned.push(ref));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const all = (id: string) => [...el.querySelectorAll<HTMLElement>(`[data-testid=${id}]`)];
    return { el, all, unpinned };
  }

  it('shows the pinned badges in the order they were pinned, with how many of five', () => {
    const { el, all } = render(board({ pinned: ['weeks', 'school:7', 'gone'] }));
    // A pinned badge they no longer have is left out.
    expect(
      all('pinned').map((p) => textOf(p.querySelector<HTMLElement>(':scope > span')!)),
    ).toEqual(['badges.names.weeks', 'Student of the month']);
    expect(textOf(all('pins-count')[0])).toBe('badges.progress');
    expect(textOf(el)).toContain('badges.pinned.title');
    expect(textOf(el)).toContain('badges.pinned.help');
  });

  it('takes a badge off with its own button', () => {
    const { all, unpinned } = render(board({ pinned: ['weeks', 'school:7'] }));
    all('unpin')[1].click();
    expect(unpinned).toEqual(['school:7']);
  });

  it('says how to pin one when none is pinned', () => {
    const { el, all } = render(board());
    expect(all('pinned')).toEqual([]);
    expect(textOf(el)).toContain('badges.pinned.empty');
  });
});
