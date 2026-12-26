import { TestBed } from '@angular/core/testing';
import { student } from '../../../../../testing/fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { disciplineBadges } from '../discipline-badges/discipline-badges.utils';
import { StudentSort } from '../students-list.utils';
import { StudentsTableComponent } from './students-table.component';

describe('StudentsTableComponent', () => {
  const lola = student({ id: 1, name: 'Lola', enrolments_count: 2, discipline_ids: [1, 2] });
  const ana = student({ id: 2, name: 'Ana', enrolments_count: 3, absences_count: 4, phone: '600' });
  const pepe = student({ id: 3, name: 'pepe', active: false, enrolments_count: 0 });
  const eva = student({ id: 4, name: 'Eva', invitation_pending: true, enrolments_count: 1 });
  const nora = student({ id: 5, name: 'Nora', enrolments_count: 0, previous_discipline_ids: [2] });
  const badges = disciplineBadges([
    { id: 2, name: 'Balboa' },
    { id: 1, name: 'Lindy hop' },
  ]);

  function render(sort: StudentSort | null = null, selected: number[] = []) {
    TestBed.configureTestingModule({
      imports: [StudentsTableComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(StudentsTableComponent);
    fixture.componentRef.setInput('students', [lola, ana, pepe, eva, nora]);
    fixture.componentRef.setInput('badges', badges);
    fixture.componentRef.setInput('sort', sort);
    fixture.componentRef.setInput('selected', new Set(selected));
    fixture.componentRef.setInput('previousTerm', 'Summer');
    const sorted: StudentSort[] = [];
    fixture.componentInstance.sortChange.subscribe((s) => sorted.push(s));
    const ticked: number[][] = [];
    fixture.componentInstance.selectedChange.subscribe((s) => ticked.push([...s]));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const names = () =>
      [...el.querySelectorAll('tbody tr td:nth-child(2) .font-medium')].map((n) =>
        textOf(n as HTMLElement),
      );
    const heading = (i: number) => el.querySelectorAll<HTMLElement>('thead th')[i];
    const sortBy = (i: number) => heading(i).querySelector('button')!.click();
    const box = (row: number) =>
      el
        .querySelectorAll<HTMLButtonElement>('tbody tr')
        [row].querySelector<HTMLButtonElement>('button[role="checkbox"]')!;
    const pageBox = () => heading(0).querySelector<HTMLButtonElement>('button[role="checkbox"]')!;
    return { el, fixture, names, heading, sortBy, sorted, ticked, box, pageBox };
  }

  it('draws the rows in the order given and links every row to the student', () => {
    const { el, names } = render();
    expect(names()).toEqual(['Lola', 'Ana', 'pepe', 'Eva', 'Nora']);
    expect(el.querySelector('tbody a')!.getAttribute('href')).toBe('/manager/students/1');
    const text = textOf(el);
    expect(text).toContain('600');
    expect(text).toContain('setup.accountInactive');
    expect(text).toContain('students.pending');
    expect(text).toContain('students.filters.noClasses');
  });

  it("shows each student's disciplines as badges, in the disciplines' order", () => {
    const { el } = render();
    const first = el.querySelector('tbody tr')!;
    const shorts = [...first.querySelectorAll('[data-slot="discipline-badge"] [aria-hidden]')].map(
      (b) => b.textContent,
    );
    expect(shorts).toEqual(['BA', 'LH']);
    expect(textOf(el.querySelectorAll('tbody tr')[1] as HTMLElement)).toContain('—');
    const before = el
      .querySelectorAll('tbody tr')[4]
      .querySelector('[data-slot="discipline-badge"]')!;
    expect(before.classList).toContain('opacity-50');
    expect(before.querySelector('.sr-only')!.textContent).toBe('students.badgeBefore');
  });

  it('ticks a row, or the whole page from the heading', () => {
    const { box, pageBox, ticked } = render(null, [9, 2]);
    expect(box(1).getAttribute('aria-checked')).toBe('true');
    expect(pageBox().getAttribute('aria-checked')).toBe('mixed');
    box(0).click();
    box(1).click();
    expect(ticked).toEqual([[9, 2, 1], [9]]);
    pageBox().click();
    expect(ticked[2]).toEqual([9, 2, 1, 3, 4, 5]);
  });

  it('unticks the whole page from the heading when every row is ticked', () => {
    const { pageBox, ticked } = render(null, [1, 2, 3, 4, 5, 9]);
    expect(pageBox().getAttribute('aria-checked')).toBe('true');
    pageBox().click();
    expect(ticked).toEqual([[9]]);
  });

  it('asks to sort by a heading, and marks the current sort', () => {
    const { sortBy, sorted, heading } = render({ key: 'classes', dir: 'desc' });
    expect(heading(5).getAttribute('aria-sort')).toBe('descending');
    expect(heading(1).getAttribute('aria-sort')).toBe('none');
    sortBy(1);
    sortBy(5);
    expect(sorted).toEqual([
      { key: 'name', dir: 'asc' },
      { key: 'classes', dir: 'asc' },
    ]);
  });

  it('marks a name sort going up', () => {
    const { heading } = render({ key: 'name', dir: 'asc' });
    expect(heading(1).getAttribute('aria-sort')).toBe('ascending');
  });
});
