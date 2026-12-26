import { TestBed } from '@angular/core/testing';
import { StudentApiService } from '../../../core/student-api.service';
import { myLevels } from '../../../../testing/progress.fixtures';
import {
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../testing/providers';
import { MyLevelsComponent } from './my-levels.component';

describe('MyLevelsComponent', () => {
  async function render(
    levels: StandIns<StudentApiService>['levels'] = vi.fn().mockResolvedValue(myLevels()),
    card = false,
  ) {
    const api = mockService(StudentApiService, { levels });
    TestBed.configureTestingModule({
      imports: [MyLevelsComponent],
      providers: [provideTestApp(), api.provider],
    });
    const fixture = TestBed.createComponent(MyLevelsComponent);
    fixture.componentRef.setInput('card', card);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return {
      el,
      tiles: [...el.querySelectorAll<HTMLElement>('[data-testid=style-levels]')],
      roles: [...el.querySelectorAll<HTMLElement>('[data-testid=role-level]')],
    };
  }

  it('shows a tile per style and, in it, the level of each role', async () => {
    const { el, tiles, roles } = await render();
    expect(textOf(el)).toContain('levels.title');
    expect(tiles.length).toBe(2);
    expect(textOf(tiles[0])).toContain('Lindy hop');
    expect(tiles[0].style.getPropertyValue('--tint')).not.toBe('');

    // Advanced as a leader, Beginners as a follower.
    expect(roles.map((r) => r.dataset['role'])).toEqual([
      'roles.leader',
      'roles.follower',
      undefined,
    ]);
    expect(textOf(roles[0])).toMatch(/roles\.leader.*Advanced.*levels\.stepOf.*levels\.since/);
    expect(textOf(roles[1])).toMatch(/roles\.follower.*Beginners/);
    const stairs = roles[0].querySelectorAll('app-level-stairs .step');
    expect([...stairs].map((s) => (s as HTMLElement).dataset['state'])).toEqual([
      'done',
      'done',
      'here',
    ]);
    // Only the leader stands on the style's last level.
    expect(roles.map((r) => !!r.querySelector('[data-testid=top]'))).toEqual([true, false, false]);
    expect(textOf(roles[0].querySelector<HTMLElement>('[data-testid=top]')!)).toBe('levels.top');
  });

  it('lists the levels a role went through, and says which it is in', async () => {
    const { roles } = await render();
    const path = [...roles[0].querySelectorAll<HTMLElement>('[data-testid=path] > li')];
    expect(path.map((p) => p.getAttribute('aria-current'))).toEqual([null, 'step']);
    expect(textOf(path[0])).toMatch(/Beginners/);
    expect(textOf(path[1])).toMatch(/Advanced\s*levels\.since/);
    // A single level is no path.
    expect(roles[1].querySelector('[data-testid=path]')).toBe(null);
  });

  it('says so for a style they are not dancing now, with until when', async () => {
    const { tiles, roles } = await render();
    expect(tiles.map((t) => t.dataset['active'])).toEqual(['true', 'false']);
    expect(textOf(tiles[0])).not.toContain('levels.notNow');
    expect(textOf(tiles[1])).toContain('levels.notNow');
    // Danced alone: no role to name.
    expect(textOf(roles[2])).not.toContain('roles.');
    expect(textOf(roles[2])).toMatch(/Open.*levels\.until/);
  });

  it('is a card with a link to the Progress page on the profile, without the paths', async () => {
    const { el } = await render(undefined, true);
    const card = el.querySelector<HTMLElement>('section[data-testid=my-levels]')!;
    expect(textOf(card)).toMatch(/levels\.title\s*levels\.help/);
    expect(card.querySelector('[data-testid=path]')).toBe(null);
    expect(card.querySelector('a')!.getAttribute('href')).toBe('/student/progress');
    expect(textOf(card)).not.toContain('levels.how');
    TestBed.resetTestingModule();
    expect(textOf((await render()).el)).toContain('levels.how');
  });

  it('draws nothing without classes or when the levels cannot be loaded', async () => {
    expect((await render(vi.fn().mockResolvedValue({ styles: [] }))).el.children.length).toBe(0);
    TestBed.resetTestingModule();
    expect((await render(vi.fn().mockRejectedValue(new Error('x')))).el.children.length).toBe(0);
  });
});
