import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../core/language.service';
import { TeacherScope, TeacherSession } from '../../../core/school.model';
import { TeacherApiService } from '../../../core/teacher-api.service';
import { addDays } from '../../../shared/dates.utils';
import { loader } from '../../../shared/loader.utils';
import { UI } from '../../../shared/ui.imports';
import { CalendarDay, CalendarService } from '../../../shared/calendar/calendar.service';
import { shownWeek } from '../../../shared/calendar/shown-week.utils';
import { WeekViewComponent } from '../../../shared/calendar/week-view/week-view.component';
import { SessionBlockComponent } from '../../../shared/calendar/session-block/session-block.component';
import { WeekNavComponent } from '../../../shared/calendar/week-nav/week-nav.component';

/**
 * The class calendar for a teacher: the week of the classes they see (theirs,
 * or the whole school's as the managers chose), with who is coming. A click
 * opens the date. When they see every class, their own are outlined. From
 * 1024 px the whole week fits the width; on phones one day at a time under a
 * strip of days, as in the managers' calendar.
 */
@Component({
  selector: 'app-teacher-calendar-page',
  imports: [UI, RouterLink, SessionBlockComponent, WeekNavComponent, WeekViewComponent],
  templateUrl: './teacher-calendar.component.html',
  styleUrl: './teacher-calendar.component.scss',
})
export class TeacherCalendarComponent {
  private readonly api = inject(TeacherApiService);
  private readonly language = inject(LanguageService);
  private readonly calendar = inject(CalendarService);

  protected readonly shown = shownWeek();
  protected readonly week = loader(
    () => this.shown.start(),
    async (from) => ({ from, ...(await this.api.sessions(from, addDays(from, 6))) }),
    { keep: true },
  );
  /** Whether the week shown is still on its way, so its days are not taken for empty ones. */
  protected readonly waiting = computed(() => this.week.value()?.from !== this.shown.start());
  protected readonly scope = computed<TeacherScope>(() => this.week.value()?.scope ?? 'assigned');

  protected readonly days = computed<CalendarDay[]>(() =>
    this.calendar.week(this.shown.start(), this.week.value()?.data ?? [], this.language.current()),
  );
  /** Whether a date is one of the teacher's own, when they see every class. */
  protected mine(s: unknown): boolean {
    return this.scope() === 'all' && (s as TeacherSession).mine;
  }
}
