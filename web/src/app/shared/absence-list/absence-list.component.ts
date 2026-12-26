import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../core/language.service';
import { Absence } from '../../core/school.model';
import { formatDate } from '../dates.utils';
import { disciplineTint } from '../discipline-colour.utils';
import { UI } from '../ui.imports';

/** A list of absence notices with their class, date and whether they were in time. */
@Component({
  selector: 'app-absence-list',
  imports: [UI, RouterLink],
  templateUrl: './absence-list.component.html',
  styleUrl: './absence-list.component.scss',
})
export class AbsenceListComponent {
  readonly absences = input.required<Absence[]>();
  readonly canWithdraw = input(false);
  /** One is being taken back: the buttons wait. */
  readonly busy = input(false);
  /** The recap video of the dates that have one: its id by the date's id. */
  readonly recaps = input<Map<number, number>>(new Map());
  readonly withdraw = output<Absence>();

  private readonly language = inject(LanguageService);
  protected readonly rows = computed(() =>
    this.absences().map((a) => ({
      ...a,
      off: a.session.status === 'cancelled',
      why: this.canWithdraw() && a.session.status !== 'cancelled' ? a.kept_because : null,
      recap: this.recaps().get(a.session.id),
      tint: disciplineTint(a.session.class.discipline),
      date: formatDate(a.session.date, this.language.current(), {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    })),
  );
}
