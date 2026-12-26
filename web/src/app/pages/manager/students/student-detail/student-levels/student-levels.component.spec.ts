import { TestBed } from '@angular/core/testing';
import { StyleLevels } from '../../../../../core/models/levels.model';
import { myLevels } from '../../../../../../testing/progress.fixtures';
import { provideTestApp, textOf } from '../../../../../../testing/providers';
import { StudentLevelsComponent } from './student-levels.component';

describe('StudentLevelsComponent', () => {
  function render(styles: StyleLevels[] = myLevels().styles) {
    TestBed.configureTestingModule({
      imports: [StudentLevelsComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(StudentLevelsComponent);
    fixture.componentRef.setInput('styles', styles);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      el,
      lines: [...el.querySelectorAll<HTMLElement>('[data-testid=style-levels]')],
      roles: [...el.querySelectorAll<HTMLElement>('[data-testid=role-level]')],
    };
  }

  it('shows a line per style with the level of each role', () => {
    const { el, lines, roles } = render();
    expect(textOf(el)).toContain('students.levels');
    expect(lines.length).toBe(2);
    expect(textOf(lines[0])).toMatch(/Lindy hop.*roles\.leader\s*Advanced\s*3\/3.*roles\.follower/);
    expect(textOf(roles[1])).toMatch(/roles\.follower\s*Beginners\s*1\/3/);
    // The levels as small stairs, filled up to theirs.
    const stairs = roles[0].querySelector<HTMLElement>('app-level-stairs')!;
    expect(stairs.dataset['small']).toBe('true');
    expect(stairs.querySelectorAll('.step').length).toBe(3);
  });

  it('says so for a style they are not dancing now, and names no role where there is none', () => {
    const { lines, roles } = render();
    expect(textOf(lines[0])).not.toContain('students.notDancing');
    expect(textOf(lines[1])).toContain('students.notDancing');
    expect(textOf(roles[2])).toMatch(/^Open\s*1\/1$/);
    expect(roles[2].className).toContain('opacity-60');
  });

  it('draws nothing for a student without classes', () => {
    expect(render([]).el.children.length).toBe(0);
  });
});
