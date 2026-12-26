import { TestBed } from '@angular/core/testing';
import { student } from '../../../../../testing/fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { disciplineBadges } from '../discipline-badges/discipline-badges.utils';
import { StudentsCardsComponent } from './students-cards.component';

describe('StudentsCardsComponent', () => {
  function render() {
    TestBed.configureTestingModule({
      imports: [StudentsCardsComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(StudentsCardsComponent);
    fixture.componentRef.setInput('students', [
      student({ id: 1, name: 'Lola Paz', discipline_ids: [1], enrolments_count: 2, phone: '600' }),
      student({ id: 2, name: 'Ana', invitation_pending: true, enrolments_count: 0 }),
      student({ id: 3, name: 'Pepe', active: false, enrolments_count: 0 }),
      student({ id: 4, name: 'Nora', enrolments_count: 0, previous_discipline_ids: [1] }),
    ]);
    fixture.componentRef.setInput('badges', disciplineBadges([{ id: 1, name: 'Balboa' }]));
    fixture.componentRef.setInput('previousTerm', 'Summer');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { el, rows: [...el.querySelectorAll<HTMLElement>('li')] };
  }

  it('links each student, with initials, status and contact details', () => {
    const { el, rows } = render();
    expect(rows.length).toBe(4);
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/manager/students/1');
    expect(rows[0].querySelector('a > [aria-hidden="true"]')!.textContent).toBe('LP');
    expect(textOf(rows[0])).toContain('· 600');
    expect(textOf(rows[1])).toContain('students.pending');
    expect(textOf(rows[2])).toContain('setup.accountInactive');
    expect(textOf(rows[3])).toContain('students.filters.noClasses');
  });

  it('shows the disciplines and how many classes, or the disciplines of the term before', () => {
    const { rows } = render();
    expect(textOf(rows[0])).toContain('BA');
    expect(textOf(rows[0])).toContain('students.classCount.other');
    expect(rows[1].querySelector('[data-slot="discipline-badge"]')).toBeNull();
    const before = rows[3].querySelector('[data-slot="discipline-badge"]')!;
    expect(before.classList).toContain('opacity-50');
    expect(textOf(rows[3])).not.toContain('students.classCount');
  });
});
