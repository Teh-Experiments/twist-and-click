import { Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../core/language.service';
import { SchoolClockService } from '../../core/school-clock.service';
import { Enrolment } from '../../core/school.model';
import { changedRole, enrolmentSpan } from '../enrolment.utils';

/**
 * "From 2 Nov · until 5 Dec", or "Left on 5 Dec" for one that ended; nothing
 * for an enrolment that covers the whole term.
 */
@Component({
  selector: 'app-enrolment-dates',
  imports: [TranslatePipe],
  templateUrl: './enrolment-dates.component.html',
  styleUrl: './enrolment-dates.component.scss',
})
export class EnrolmentDatesComponent {
  private readonly language = inject(LanguageService);
  private readonly today = inject(SchoolClockService).today;

  readonly enrolment = input.required<Enrolment>();
  /** The ones listed with it: one of them may be theirs in the same class with another role. */
  readonly among = input.required<Enrolment[]>();

  protected readonly dates = computed(() =>
    enrolmentSpan(this.enrolment(), this.language.current(), this.today()),
  );
  /** Out of the class, or still in it with another role. */
  protected readonly leftKey = computed(() =>
    changedRole(this.enrolment(), this.among(), this.today())
      ? 'enrolments.changedRole'
      : 'enrolments.leftOn',
  );
}
