import { TestBed } from '@angular/core/testing';
import { RenewingStudent } from '../../../../../core/school.model';
import { classSummary } from '../../../../../../testing/fixtures';
import { renewing } from '../../../../../../testing/term-change.fixtures';
import { provideTestApp, settle, textOf } from '../../../../../../testing/providers';
import { AnswerListComponent, Mark } from './answer-list.component';

describe('AnswerListComponent', () => {
  const students = [
    renewing({ id: 1, name: 'Ana', reminded_at: '2026-12-20T12:00:00Z' }),
    renewing({ id: 2, name: 'Ben' }),
    renewing({ id: 3, name: 'Cai', going_on: true }),
    renewing({ id: 4, name: 'Dan', enrolled: true }),
    renewing({
      id: 5,
      name: 'Eva',
      going_on: false,
      classes: [
        { class: classSummary(), role: null, runs: false, enrolled: false, added_later: false },
      ],
    }),
  ];

  async function render() {
    TestBed.configureTestingModule({
      imports: [AnswerListComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(AnswerListComponent);
    const show = async (list: RenewingStudent[]) => {
      fixture.componentRef.setInput('students', list);
      await settle(fixture);
    };
    fixture.componentRef.setInput('next', 'Winter');
    const marks: [number, boolean | null][] = [];
    // As the page does: shown at once in its new group.
    fixture.componentInstance.marked.subscribe(({ student, goingOn }: Mark) => {
      marks.push([student.id, goingOn]);
      const now = fixture.componentInstance.students();
      fixture.componentRef.setInput(
        'students',
        now.map((s) => (s.id === student.id ? { ...s, going_on: goingOn } : s)),
      );
    });
    await show(students);
    document.body.append(fixture.nativeElement);
    const el = fixture.nativeElement as HTMLElement;
    const group = (key: string) => el.querySelector<HTMLElement>(`[data-testid=answers-${key}]`)!;
    const open = async (key: string) => {
      group(key).querySelector<HTMLButtonElement>('h3 button')!.click();
      await settle(fixture);
    };
    const press = async (id: number, value: boolean) => {
      el.querySelector<HTMLButtonElement>(`#answer-${id}-${value}`)!.click();
      await settle(fixture);
    };
    return { fixture, el, group, open, press, marks };
  }

  it('starts with those without an answer, and opens the other groups', async () => {
    const { el, group, open } = await render();
    expect(textOf(group('unanswered'))).toContain('Ana');
    expect(textOf(group('unanswered'))).toContain('termChange.who.reminded');
    expect(textOf(el)).not.toContain('Cai');
    await open('stays');
    expect(textOf(group('stays'))).toContain('Lindy Hop Beginners');
    expect(textOf(group('stays'))).toContain('termChange.who.enrolled');
    await open('leaves');
    expect(textOf(group('leaves'))).toContain('termChange.who.closed');
    await open('leaves');
    expect(textOf(group('leaves'))).not.toContain('Eva');
  });

  it('has the same two buttons on every row, off for who is in the new term', async () => {
    const { el, open } = await render();
    await open('stays');
    const state = (id: number) =>
      [true, false].map((v) => {
        const b = el.querySelector<HTMLButtonElement>(`#answer-${id}-${v}`)!;
        return [b.getAttribute('aria-pressed'), b.disabled];
      });
    expect(state(1)).toEqual([
      ['false', false],
      ['false', false],
    ]);
    expect(state(3)).toEqual([
      ['true', false],
      ['false', false],
    ]);
    expect(state(4)).toEqual([
      ['true', true],
      ['false', true],
    ]);
  });

  it('marks, takes the mark back, and moves the focus on', async () => {
    const { el, group, open, press, marks } = await render();
    await press(1, true);
    expect(document.activeElement?.id).toBe('answer-2-true');
    await press(2, false);
    expect(document.activeElement?.id).toBe('answers-unanswered');
    expect(textOf(group('unanswered'))).toContain('termChange.who.nobody');
    await open('stays');
    await press(3, true);
    expect(marks).toEqual([
      [1, true],
      [2, false],
      [3, null],
    ]);
    el.remove();
  });

  it('searches every group', async () => {
    const { fixture, el } = await render();
    const box = el.querySelector<HTMLInputElement>('input')!;
    box.value = 'eva@';
    box.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(textOf(el)).toContain('Eva');
    expect(textOf(el)).not.toContain('Ana');
    el.remove();
  });
});
