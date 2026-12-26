import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../../core/language.service';
import { StyleLevels } from '../../../../../core/models/levels.model';
import { Enrolment } from '../../../../../core/school.model';
import { AbsenceListComponent } from '../../../../../shared/absence-list/absence-list.component';
import { formatDate } from '../../../../../shared/dates.utils';
import { disciplineTint } from '../../../../../shared/discipline-colour.utils';
import { countKey } from '../../../../../shared/labels.utils';
import { rolePath } from '../../../../../shared/levels/levels.utils';
import { UI } from '../../../../../shared/ui.imports';
import { StudentClassesComponent } from '../student-classes/student-classes.component';
import { PastTerm } from '../student-detail.utils';

/**
 * The History tab of a student: what is over. First the levels each of
 * their roles went through in each style, then every term that ended, the
 * latest first, with the classes they were in (one can still be deleted),
 * the notices they gave in it and a link to that term's statistics.
 */
@Component({
  selector: 'app-student-history',
  imports: [UI, RouterLink, AbsenceListComponent, StudentClassesComponent],
  host: { class: 'flex flex-col gap-8' },
  templateUrl: './student-history.component.html',
  styleUrl: './student-history.component.scss',
})
export class StudentHistoryComponent {
  private readonly language = inject(LanguageService);

  /** The terms that ended, the latest first. */
  readonly terms = input.required<PastTerm[]>();
  readonly levels = input.required<StyleLevels[]>();
  /** Delete an enrolment of an earlier term. */
  readonly remove = output<Enrolment>();

  protected readonly countKey = countKey;

  /** A line per style and role with the levels it went through. */
  protected readonly paths = computed(() => {
    const lang = this.language.current();
    return this.levels().flatMap((s) =>
      s.roles.map((r) => ({
        key: `${s.discipline.id}-${r.role}`,
        tint: disciplineTint(s.discipline),
        style: s.discipline.name,
        role: r.role ? `roles.${r.role}` : null,
        steps: rolePath(r, lang),
      })),
    );
  });

  protected readonly rows = computed(() => {
    const lang = this.language.current();
    const day = (d: string) =>
      formatDate(d, lang, { day: 'numeric', month: 'short', year: 'numeric' });
    return this.terms().map((t) => ({ t, dates: `${day(t.starts_on)} – ${day(t.ends_on)}` }));
  });
}
