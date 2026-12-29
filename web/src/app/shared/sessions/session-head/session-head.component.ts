import { Location } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { LanguageService } from '../../../core/language.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { SessionDetail, TeacherSessionDetail } from '../../../core/school.model';
import { formatDate } from '../../dates.utils';
import { STAGE, UI } from '../../ui.imports';
import { FINISHED, isFinished, sessionStatus } from '../session-status.utils';

/**
 * The top of a class date's page, for managers and teachers: Back, arrows to
 * the class's previous and next date, then when and where it is, who teaches
 * it and its status. The page puts its own buttons beside the title
 * (`actions`), more labels in the row of the status (`chips`), and whatever
 * else it has to say under it.
 */
@Component({
  selector: 'app-session-head',
  imports: [UI, STAGE],
  templateUrl: './session-head.component.html',
  styleUrl: './session-head.component.scss',
  host: { class: 'block' },
})
export class SessionHeadComponent {
  private readonly language = inject(LanguageService);
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly clock = inject(SchoolClockService);

  /** Null while it is on its way. */
  readonly session = input.required<SessionDetail | TeacherSessionDetail | null>();
  readonly failed = input(false);
  /** The section it belongs to, /manager or /teacher: Back goes there when there is no page before. */
  readonly home = input.required<string>();

  /** Whether this page was reached from another screen of the app, so Back can return there. */
  private readonly cameFromApp = (history.state?.navigationId ?? 1) > 1;

  protected readonly status = computed(() => {
    const s = this.session();
    if (!s) return null;
    return isFinished(s, this.clock.now())
      ? FINISHED
      : sessionStatus(s, s.counts, s.date === this.clock.today());
  });

  protected readonly dateLabel = computed(() => {
    const s = this.session();
    return s
      ? formatDate(s.date, this.language.current(), {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : '';
  });

  back(): void {
    if (this.cameFromApp) this.location.back();
    else void this.router.navigateByUrl(this.home());
  }

  /** Another date of the same class, in place of this one. */
  async go(id: number): Promise<void> {
    await this.router.navigate([`${this.home()}/sessions`, id], { replaceUrl: true });
  }
}
