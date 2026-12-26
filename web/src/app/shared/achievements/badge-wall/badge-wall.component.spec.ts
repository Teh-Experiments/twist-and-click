import { TestBed } from '@angular/core/testing';
import { board } from '../../../../testing/achievements.fixtures';
import { provideTestApp, textOf } from '../../../../testing/providers';
import { BadgeWallComponent } from './badge-wall.component';

describe('BadgeWallComponent', () => {
  function render(data = board(), canPin = false, wide = false) {
    TestBed.configureTestingModule({
      imports: [BadgeWallComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(BadgeWallComponent);
    fixture.componentRef.setInput('board', data);
    fixture.componentRef.setInput('canPin', canPin);
    fixture.componentRef.setInput('wide', wide);
    const pinned: string[] = [];
    fixture.componentInstance.pin.subscribe((ref) => pinned.push(ref));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const all = (id: string) => [...el.querySelectorAll<HTMLElement>(`[data-testid=${id}]`)];
    return { el, all, pinned };
  }

  it('lists the badges by family, the school own first, leaving empty families out', () => {
    const { all } = render();
    expect(all('family').map((f) => textOf(f.querySelector('h3')!))).toEqual([
      'badges.fromSchool',
      'badges.families.showing_up',
      'badges.families.steady',
      'badges.families.team_player',
      'badges.families.exploring',
      'badges.families.loyalty',
    ]);
    expect(all('badge').map((b) => b.dataset['earned'])).toEqual([
      'true',
      'true',
      'true',
      'true',
      'true',
      'false',
      'false',
    ]);
  });

  it('shows an earned badge with its date, its steps and how far the next one is', () => {
    const classes = render().all('badge')[1];
    const text = textOf(classes);
    expect(text).toContain('badges.names.classes');
    expect(text).toContain('3 nov 2026');
    expect(text).toContain('badges.how.classes');
    expect(classes.querySelector('app-badge')!.getAttribute('data-state')).toBe('earned');
    const steps = [...classes.querySelectorAll<HTMLElement>('[data-testid=steps] > span')];
    expect(steps.map((s) => s.textContent!.trim())).toEqual([
      '1',
      '10',
      '25',
      '50',
      '100',
      '250',
      '500',
    ]);
    expect(steps.filter((s) => s.className.includes('bg-primary')).length).toBe(2);
    const meter = classes.querySelector('[role=meter]')!;
    expect(meter.getAttribute('aria-valuenow')).toBe('22');
    expect(meter.getAttribute('aria-valuemax')).toBe('25');
  });

  it('shows a badge to earn as an outline, and one earned many times with its count', () => {
    const { all } = render();
    const roles = all('badge')[5];
    expect(roles.querySelector('app-badge')!.getAttribute('data-state')).toBe('locked');
    expect(roles.querySelector('[data-testid=steps]')).toBeNull();
    expect(roles.querySelector('[data-testid=next]')).toBeNull();
    expect(textOf(all('badge')[3].querySelector<HTMLElement>('app-badge')!)).toBe('×3');
  });

  it('shows the school badge with its note', () => {
    const text = textOf(render().all('badge')[0]);
    expect(text).toContain('Student of the month');
    expect(text).toContain('For the one who lifts the class');
    expect(text).toContain('“Great energy”');
    expect(text).toContain('10 ene 2027');
  });

  it('runs in two columns on a wide page when asked to', () => {
    expect(render().el.className).toBe('block');
    TestBed.resetTestingModule();
    const { el, all } = render(board(), false, true);
    expect(el.className).toContain('xl:columns-2');
    // A family never breaks across the two columns.
    expect(all('family').every((f) => f.className.includes('break-inside-avoid'))).toBe(true);
  });

  it('says how many surprises are left', () => {
    expect(textOf(render().all('secrets')[0])).toContain('badges.secrets.one');
    TestBed.resetTestingModule();
    expect(textOf(render(board({ secrets: 2 })).all('secrets')[0])).toContain(
      'badges.secrets.other',
    );
    TestBed.resetTestingModule();
    expect(render(board({ secrets: 0 })).all('secrets')).toEqual([]);
  });

  it('lets the student pin earned badges, up to five', () => {
    expect(render().all('pin')).toEqual([]);

    TestBed.resetTestingModule();
    const { all, pinned } = render(board({ pinned: ['weeks'] }), true);
    // One per earned badge: the school's, classes, weeks, full month and rescue.
    expect(all('pin').length).toBe(5);
    expect(all('pin').map((b) => b.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'true',
      'false',
      'false',
    ]);
    all('pin')[0].click();
    all('pin')[2].click();
    expect(pinned).toEqual(['school:7', 'weeks']);

    TestBed.resetTestingModule();
    const full = render(
      board({ pinned: ['weeks', 'classes', 'full_month', 'rescue', 'school:7'] }),
      true,
    );
    expect(full.all('pin').every((b) => !(b as HTMLButtonElement).disabled)).toBe(true);
    TestBed.resetTestingModule();
    const five = render(board({ pinned: ['weeks', 'classes', 'full_month', 'rescue', 'x'] }), true);
    expect((five.all('pin')[0] as HTMLButtonElement).disabled).toBe(true);
  });

  it('makes a pinned badge stand out: tinted row, a bar on its edge, a tag, a filled pin', () => {
    const { all } = render(board({ pinned: ['weeks', 'school:7'] }), true);
    const rows = all('badge');
    const pinnedRows = rows.filter((r) => r.className.includes('bg-brand-soft'));
    expect(pinnedRows).toEqual([rows[0], rows[2]]);
    expect(pinnedRows[0].className).toContain('shadow-[inset_4px_0_0_var(--color-primary)]');
    expect(all('pinned-tag').length).toBe(2);
    expect(textOf(rows[2])).toContain('badges.pinned.tag');
    expect(all('pin')[2].className).toContain('bg-primary');
    expect(all('pin')[1].className).toContain('border');
    expect(all('pin')[1].className).not.toContain('bg-primary');

    // Seen by someone who cannot pin (a manager), nothing is marked.
    TestBed.resetTestingModule();
    const seen = render(board({ pinned: ['weeks'] }));
    expect(seen.all('pinned-tag')).toEqual([]);
    expect(seen.all('badge').some((r) => r.className.includes('bg-brand-soft'))).toBe(false);
  });
});
