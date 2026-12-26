import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Student } from '../../../../core/school.model';
import { countKey } from '../../../../shared/labels.utils';
import { UI } from '../../../../shared/ui.imports';
import { DisciplineBadgesComponent } from '../discipline-badges/discipline-badges.component';
import { DisciplineBadge, studentBadges } from '../discipline-badges/discipline-badges.utils';
import { avatarClass, initials } from '../../../../shared/student-avatar.utils';
import { AccountStatusComponent } from '../../../../shared/account-status/account-status.component';

/**
 * The students as a list, for screens narrower than 1024 px: name and
 * status, the disciplines and how many classes, with the contact details
 * on a second line. Each row opens the student.
 */
@Component({
  selector: 'app-students-cards',
  imports: [AccountStatusComponent, UI, RouterLink, DisciplineBadgesComponent],
  templateUrl: './students-cards.component.html',
  styleUrl: './students-cards.component.scss',
})
export class StudentsCardsComponent {
  readonly students = input.required<Student[]>();
  /** Every discipline's badge, by id. */
  readonly badges = input<Map<number, DisciplineBadge>>(new Map());
  /** The name of the term before the list's, for the disciplines taken then. */
  readonly previousTerm = input<string | null>(null);

  protected readonly rows = computed(() =>
    this.students().map((s) => ({
      s,
      badges: studentBadges(s, this.badges(), this.previousTerm()),
    })),
  );

  protected readonly avatar = avatarClass;
  protected readonly initials = initials;
  protected readonly countKey = countKey;
}
