import { TestBed } from '@angular/core/testing';
import { board, mockBadges } from '../../../../testing/achievements.fixtures';
import { provideTestApp, settle, textOf } from '../../../../testing/providers';
import { BadgeShelfComponent } from './badge-shelf.component';

describe('BadgeShelfComponent', () => {
  function render(data: ReturnType<typeof board> | null = board(), on = true) {
    const badges = mockBadges(data, on);
    TestBed.configureTestingModule({
      imports: [BadgeShelfComponent],
      providers: [provideTestApp(), badges.provider],
    });
    const fixture = TestBed.createComponent(BadgeShelfComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const medals = () =>
      [...el.querySelectorAll<HTMLElement>('[data-testid=medal]')].map((m) => textOf(m));
    return { fixture, el, medals, badges: badges.mock };
  }

  it('shows the latest badges, how many there are and since when they dance', () => {
    const { el, medals, badges } = render();
    expect(badges.load).toHaveBeenCalled();
    expect(medals()).toEqual([
      'Student of the month',
      '1badges.names.rescue',
      '×3badges.names.full_month',
      '10badges.names.classes',
      '8badges.names.weeks',
    ]);
    expect(textOf(el)).toContain('badges.total.other');
    expect(textOf(el)).toContain('badges.since');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/student/progress#badges');
  });

  it('shows the pinned ones first when the student chose some', () => {
    expect(render(board({ pinned: ['weeks', 'classes'] })).medals()).toEqual([
      '8badges.names.weeks',
      '10badges.names.classes',
    ]);
  });

  it('says so when there are none yet', () => {
    const { el, medals } = render(board({ badges: [], school: [], total: 0, since: null }));
    expect(medals()).toEqual([]);
    expect(textOf(el)).toContain('badges.none');
    expect(textOf(el)).toContain('badges.total.other');
    expect(textOf(el)).not.toContain('badges.since');
  });

  it('lets the student hide achievements and bring them back', async () => {
    const { fixture, el, medals, badges } = render();
    const toggle = () =>
      el.querySelector<HTMLElement>('hlm-switch button, hlm-switch [role="switch"]')!;
    toggle().click();
    expect(badges.setHidden).toHaveBeenCalledWith(true);
    await settle(fixture);
    expect(medals()).toEqual([]);
    expect(el.querySelector('[data-testid=show-badges]')).not.toBeNull();

    toggle().click();
    expect(badges.setHidden).toHaveBeenLastCalledWith(false);
  });

  it('shows nothing when the school has achievements off', () => {
    expect(render(null, false).el.querySelector('[data-testid=badge-shelf]')).toBeNull();
  });
});
