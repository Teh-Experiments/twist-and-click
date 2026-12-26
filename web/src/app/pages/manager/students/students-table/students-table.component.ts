import { Component, computed, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HlmCheckbox } from '@spartan-ng/helm/checkbox';
import { Student } from '../../../../core/school.model';
import { UI } from '../../../../shared/ui.imports';
import { DisciplineBadgesComponent } from '../discipline-badges/discipline-badges.component';
import { DisciplineBadge, studentBadges } from '../discipline-badges/discipline-badges.utils';
import { avatarClass, initials } from '../../../../shared/student-avatar.utils';
import { ariaSort, nextSort, SortKey, StudentSort } from '../students-list.utils';
import { AccountStatusComponent } from '../../../../shared/account-status/account-status.component';

/**
 * The students as a table, for wide screens: name and email, phone, the
 * disciplines they take, status, classes and absences in the list's term.
 * It draws the rows it is given; a click on a heading asks the page to sort
 * by it (names A to Z first, figures highest first; again turns it round),
 * since sorting has to happen before the list is cut into pages. A box on
 * each row ticks it for the actions above; the one in the heading ticks the
 * whole page.
 */
@Component({
  selector: 'app-students-table',
  imports: [
    AccountStatusComponent,
    UI,
    RouterLink,
    NgTemplateOutlet,
    HlmCheckbox,
    DisciplineBadgesComponent,
  ],
  templateUrl: './students-table.component.html',
  styleUrl: './students-table.component.scss',
})
export class StudentsTableComponent {
  readonly students = input.required<Student[]>();
  /** Every discipline's badge, by id. */
  readonly badges = input<Map<number, DisciplineBadge>>(new Map());
  /** The name of the term before the list's, for the disciplines taken then. */
  readonly previousTerm = input<string | null>(null);
  readonly sort = input<StudentSort | null>(null);
  readonly sortChange = output<StudentSort>();
  /** The ids ticked, on this page or others. */
  readonly selected = input<ReadonlySet<number>>(new Set());
  readonly selectedChange = output<ReadonlySet<number>>();

  protected readonly rows = computed(() =>
    this.students().map((s) => ({
      s,
      badges: studentBadges(s, this.badges(), this.previousTerm()),
    })),
  );
  protected readonly ticked = computed(
    () => this.students().filter((s) => this.selected().has(s.id)).length,
  );

  protected readonly avatar = avatarClass;
  protected readonly initials = initials;

  protected tick(id: number, on: boolean): void {
    const next = new Set(this.selected());
    if (on) next.add(id);
    else next.delete(id);
    this.selectedChange.emit(next);
  }

  /** The heading's box: the whole page on, or off. */
  protected tickPage(on: boolean): void {
    const next = new Set(this.selected());
    for (const s of this.students()) {
      if (on) next.add(s.id);
      else next.delete(s.id);
    }
    this.selectedChange.emit(next);
  }

  protected sortBy(key: SortKey): void {
    this.sortChange.emit(nextSort(this.sort(), key));
  }

  protected ariaSort(key: SortKey): 'ascending' | 'descending' | 'none' {
    return ariaSort(this.sort(), key);
  }
}
