import { Component, computed, inject, input, output } from '@angular/core';
import { LanguageService } from '../../../../core/language.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { StudentSession } from '../../../../core/school.model';
import { dayParts, formatDate, relativeDay, relativeFrom } from '../../../../shared/dates.utils';
import { RoleChipComponent } from '../../../../shared/role-chip/role-chip.component';
import { hasStarted } from '../../../../shared/sessions/session-status.utils';
import { STAGE, UI } from '../../../../shared/ui.imports';
import { UsualTimesComponent } from '../../../../shared/usual-times/usual-times.component';
import { choiceFor, deadlineSoon, keptBecause } from '../../session-actions/session-choice.utils';
import { sessionTexts } from '../../session-actions/session-texts.utils';
import { countKey } from '../../../../shared/labels.utils';

/**
 * The student's next class on the dark stage: when (the date disc and "in 4
 * days", so the long date is not repeated), what and where, their role or
 * the spot they took, and the one action that fits: "I can't go" with the
 * deadline, withdraw a notice, or give back a spot.
 */
@Component({
  selector: 'app-next-class',
  imports: [UI, STAGE, RoleChipComponent, UsualTimesComponent],
  templateUrl: './next-class.component.html',
  styleUrl: './next-class.component.scss',
})
export class NextClassComponent {
  protected readonly countKey = countKey;
  protected readonly keptBecause = keptBecause;
  private readonly language = inject(LanguageService);
  private readonly texts = sessionTexts();
  private readonly clock = inject(SchoolClockService);

  readonly session = input.required<StudentSession>();
  readonly busy = input(false);
  /** The school's maximum absences per term, shown once the student reached it. */
  readonly absenceMax = input<number | null>(null);
  readonly report = output<void>();
  readonly withdraw = output<void>();
  readonly release = output<void>();

  /** It is going on. */
  protected readonly started = computed(() => hasStarted(this.session(), this.clock.now()));
  protected readonly choice = computed(() => choiceFor(this.session(), this.clock.now()));
  /** "in 4 days", "tomorrow", and on the day itself "in 3 hours". */
  protected readonly relative = computed(() => {
    const { date, starts_at } = this.session();
    const lang = this.language.current();
    const today = this.clock.today();
    return date > today
      ? relativeDay(date, lang, today)
      : relativeFrom(starts_at, lang, this.clock.now());
  });

  /** The date disc: short weekday, day number and short month. */
  protected readonly parts = computed(() => {
    const iso = this.session().date;
    const lang = this.language.current();
    return {
      ...dayParts(iso, lang),
      month: formatDate(iso, lang, { month: 'short' }).replace('.', ''),
    };
  });

  protected readonly deadlineSoon = computed(() => deadlineSoon(this.session(), this.clock.now()));
  protected readonly deadlineText = computed(() => this.texts.deadline(this.session()));
}
