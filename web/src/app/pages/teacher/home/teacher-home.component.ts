import { Component, computed, inject } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { SchoolEventsService } from '../../../core/school-events.service';
import { NextEventsComponent } from '../../../shared/events/next-events/next-events.component';
import { LanguageService } from '../../../core/language.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { TeacherSession } from '../../../core/school.model';
import { SessionService } from '../../../core/session.service';
import { TeacherApiService } from '../../../core/teacher-api.service';
import { addDays, formatDate, fromIsoDate } from '../../../shared/dates.utils';
import { disciplineTint } from '../../../shared/discipline-colour.utils';
import { UI } from '../../../shared/ui.imports';
import { UsualTimesComponent } from '../../../shared/usual-times/usual-times.component';
import { comingText, hasStarted } from '../../../shared/sessions/session-status.utils';
import { teacherDays } from './teacher-home.utils';
import { PushOfferComponent } from '../../../shared/notifications/push-offer/push-offer.component';
import { loader } from '../../../shared/loader.utils';

/**
 * A teacher's home: today's classes, each with "Mark who didn't come" once it
 * has started, the coming week, the past week's classes, where a missed
 * mark can still be made, and the next school events.
 */
@Component({
  selector: 'app-teacher-home-page',
  imports: [
    UI,
    RouterLink,
    NgTemplateOutlet,
    NextEventsComponent,
    PushOfferComponent,
    UsualTimesComponent,
  ],
  templateUrl: './teacher-home.component.html',
  styleUrl: './teacher-home.component.scss',
})
export class TeacherHomeComponent {
  private readonly api = inject(TeacherApiService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);
  protected readonly session = inject(SessionService);
  protected readonly events = inject(SchoolEventsService);
  protected readonly today = this.clock.today;

  /** A week back and a week on; asked again when the day changes. */
  protected readonly sessions = loader(
    () => this.clock.today(),
    async (today) => (await this.api.sessions(addDays(today, -7), addDays(today, 7))).data,
    { keep: true, whenBack: true },
  );
  protected readonly days = computed(() =>
    teacherDays(this.sessions.value() ?? [], this.clock.today()),
  );
  protected readonly firstName = computed(() => (this.session.user()?.name ?? '').split(' ')[0]);
  protected readonly todayLabel = computed(() =>
    formatDate(this.clock.today(), this.language.current(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
  );
  protected readonly tint = disciplineTint;
  protected readonly comingText = comingText;

  protected started(s: TeacherSession): boolean {
    return hasStarted(s, this.clock.now());
  }

  protected over(s: TeacherSession): boolean {
    return Date.parse(s.ends_at) <= this.clock.now();
  }

  /** "Tue" and "22", for the date circle. */
  protected weekday(s: TeacherSession): string {
    return formatDate(s.date, this.language.current(), { weekday: 'short' }).replace('.', '');
  }

  protected day(s: TeacherSession): string {
    return String(fromIsoDate(s.date).getDate());
  }

  /** What is missing of a class's recap: a video where it can have one, or else notes. */
  protected recapCta(s: TeacherSession): { icon: string; key: string } | null {
    // The public demo takes no videos.
    if (s.can_add_recap && !s.has_video && !(s.has_recap && this.session.demo()))
      return { icon: 'iconoirVideoCamera', key: s.has_recap ? 'recaps.addVideo' : 'recaps.add' };
    return s.has_recap ? null : { icon: 'iconoirEditPencil', key: 'recaps.addNotes' };
  }
}
