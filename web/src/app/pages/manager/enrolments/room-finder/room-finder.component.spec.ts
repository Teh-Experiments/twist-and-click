import { TestBed } from '@angular/core/testing';
import { classSummary, classWithCounts } from '../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../testing/providers';
import { RoomFinderComponent } from './room-finder.component';

describe('RoomFinderComponent', () => {
  const solo = classWithCounts({
    id: 12,
    discipline: { id: 3, name: 'Solo jazz', partnered: false, colour: null },
    level: { id: 30, name: 'Open', position: 1 },
  });

  async function render() {
    TestBed.configureTestingModule({
      imports: [RoomFinderComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(RoomFinderComponent);
    fixture.componentRef.setInput('classes', [solo, classWithCounts(), classWithCounts({ id: 9 })]);
    fixture.componentRef.setInput('search', { levelId: null, role: null });
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, search: fixture.componentInstance.search };
  }

  it('looks for a level and a role, and clears both', async () => {
    const { fixture, el, search } = await render();
    expect(textOf(el)).not.toContain('enrolments.finder.clear');
    const { discipline, level } = classSummary();
    choose(el, '#finder-level', `${discipline.name} · ${level.name}`);
    choose(el, '#finder-role', 'roles.follower');
    await settle(fixture);
    expect(search()).toEqual({ levelId: level.id, role: 'follower' });
    clickButton(el, 'enrolments.finder.clear');
    expect(search()).toEqual({ levelId: null, role: null });
  });

  it('forgets the role for a style danced without partners', async () => {
    const { fixture, el, search } = await render();
    choose(el, '#finder-role', 'roles.leader');
    choose(el, '#finder-level', 'Solo jazz · Open');
    await settle(fixture);
    expect(search()).toEqual({ levelId: 30, role: null });
    expect(el.querySelector<HTMLButtonElement>('#finder-role')!.disabled).toBe(true);
  });
});
