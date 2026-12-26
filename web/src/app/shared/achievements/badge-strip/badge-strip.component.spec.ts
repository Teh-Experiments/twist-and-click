import { TestBed } from '@angular/core/testing';
import { board, mockBadges } from '../../../../testing/achievements.fixtures';
import { provideTestApp, textOf } from '../../../../testing/providers';
import { BadgeStripComponent } from './badge-strip.component';

describe('BadgeStripComponent', () => {
  function render(data: ReturnType<typeof board> | null = board()) {
    const badges = mockBadges(data);
    TestBed.configureTestingModule({
      imports: [BadgeStripComponent],
      providers: [provideTestApp(), badges.provider],
    });
    const fixture = TestBed.createComponent(BadgeStripComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      el,
      strip: el.querySelector<HTMLAnchorElement>('[data-testid=badge-strip]'),
      badges: badges.mock,
    };
  }

  it('loads the badges and leads to the progress page with the run and the latest three', () => {
    const { strip, badges } = render();
    expect(badges.load).toHaveBeenCalled();
    expect(strip!.getAttribute('href')).toBe('/student/progress#badges');
    expect(textOf(strip!)).toContain('badges.run.other');
    expect(textOf(strip!)).toContain('badges.total.other');
    expect(strip!.querySelectorAll('app-badge').length).toBe(3);
  });

  it('says the run is paused after a notice in time', () => {
    const { strip } = render(board({ run: { current: 1, longest: 4, paused: true } }));
    expect(textOf(strip!)).toContain('badges.run.one');
    expect(textOf(strip!)).toContain('badges.runPaused');
  });

  it('shows the badges alone when no run is on', () => {
    const { strip } = render(board({ run: { current: 0, longest: 4, paused: false }, total: 1 }));
    expect(textOf(strip!)).toContain('badges.total.one');
    expect(textOf(strip!)).toContain('badges.seeProgress');
  });

  it('shows nothing before the first class, or without achievements', () => {
    const empty = board({ run: { current: 0, longest: 0, paused: false }, total: 0 });
    expect(render(empty).strip).toBeNull();
    TestBed.resetTestingModule();
    expect(render(null).strip).toBeNull();
  });

  it('shows what is new above the line', () => {
    const { el } = render(board({ unseen: [{ ref: 'classes', step: 10 }] }));
    expect(el.querySelector('[data-testid=celebration]')).not.toBeNull();
  });
});
