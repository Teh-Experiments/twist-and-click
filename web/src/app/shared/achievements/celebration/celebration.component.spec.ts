import { TestBed } from '@angular/core/testing';
import { badge, board, mockBadges } from '../../../../testing/achievements.fixtures';
import { clickButton, provideTestApp, textOf } from '../../../../testing/providers';
import { CelebrationComponent } from './celebration.component';

describe('CelebrationComponent', () => {
  function render(data = board()) {
    const badges = mockBadges(data);
    TestBed.configureTestingModule({
      imports: [CelebrationComponent],
      providers: [provideTestApp(), badges.provider],
    });
    const fixture = TestBed.createComponent(CelebrationComponent);
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, badges: badges.mock };
  }

  it('shows nothing when nothing is new', () => {
    expect(render().el.querySelector('[data-testid=celebration]')).toBeNull();
  });

  it('shows one new badge big, at the step just reached', () => {
    const { el, badges } = render(board({ unseen: [{ ref: 'classes', step: 10 }] }));
    expect(textOf(el)).toContain('badges.new.one');
    expect(textOf(el)).toContain('badges.names.classes');
    const medal = el.querySelector<HTMLElement>('app-badge')!;
    expect(medal.className).toContain('medal-lg');
    expect(textOf(medal)).toBe('10');

    clickButton(el, 'badges.new.ok');
    expect(badges.seen).toHaveBeenCalled();
  });

  it('shows several together, the latest first, with the school own by name', () => {
    const { el } = render(
      board({
        unseen: [
          { ref: 'weeks', step: 8 },
          { ref: 'school:7', step: 0 },
        ],
      }),
    );
    expect(textOf(el)).toContain('badges.new.other');
    const names = [...el.querySelectorAll('li')].map((li) => textOf(li));
    expect(names).toEqual(['Student of the month', '8badges.names.weeks']);
    expect(el.querySelector('app-badge')!.className).toContain('medal-md');
    expect(el.querySelector('[data-testid=more]')).toBeNull();
  });

  it('draws the latest six and counts the rest', () => {
    const keys = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    const { el } = render(
      board({
        badges: keys.map((key) => badge({ key, family: 'loyalty' })),
        unseen: keys.map((ref) => ({ ref, step: 10 })),
      }),
    );
    expect(el.querySelectorAll('li').length).toBe(6);
    expect(textOf(el.querySelector<HTMLElement>('[data-testid=more]')!)).toContain(
      'badges.new.more',
    );
    // A loyalty badge is dark like the card, so it takes the brand colour here.
    expect(el.querySelector('app-badge')!.className).toContain('tone-brand');
  });
});
