import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../core/language.service';
import { SchoolClockService } from '../../core/school-clock.service';
import { KeptBecause } from '../../core/models/absences.model';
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
  private readonly now = inject(SchoolClockService).now;
  protected readonly rows = computed(() =>
    this.absences().map((a) => ({
      ...a,
      off: a.session.status === 'cancelled',
      ...this.back(a),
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

  /** Whether they can take it back, or why not; its deadline may have passed with the page open. */
  private back(a: Absence): { canTakeBack: boolean; why: KeptBecause | null } {
    if (!this.canWithdraw() || a.session.status === 'cancelled')
      return { canTakeBack: false, why: null };
    if (a.can_withdraw && Date.parse(a.deadline) <= this.now())
      return { canTakeBack: false, why: 'deadline' };
    return { canTakeBack: a.can_withdraw, why: a.kept_because ?? null };
  }
}
