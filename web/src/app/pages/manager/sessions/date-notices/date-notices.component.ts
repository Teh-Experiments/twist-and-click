import { Component, computed, input, output } from '@angular/core';
import { SessionDetail, TeacherAbsence } from '../../../../core/school.model';
import { UI } from '../../../../shared/ui.imports';
import { UsualTimesComponent } from '../../../../shared/usual-times/usual-times.component';

/**
 * What is out of the ordinary about a date, on its manager's page: another
 * time, room or teacher than every week, with the way back, and the teachers
 * who can't teach it, each until someone else does or it is marked as sorted
 * out.
 */
@Component({
  selector: 'app-date-notices',
  imports: [UI, UsualTimesComponent],
  host: { class: 'flex flex-col gap-3' },
  templateUrl: './date-notices.component.html',
  styleUrl: './date-notices.component.scss',
})
export class DateNoticesComponent {
  readonly session = input.required<SessionDetail>();
  /** The date goes ahead and has not started, so it can still change. */
  readonly open = input(false);
  readonly busy = input(false);
  readonly moveBack = output<void>();
  /** Choose who teaches it. */
  readonly teachers = output<void>();
  readonly teachersBack = output<void>();
  readonly settle = output<TeacherAbsence>();

  protected readonly away = computed(() => this.session().teachers_away ?? []);
}
