import { Component, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../../core/language.service';
import { SystemApiService } from '../../../../../core/system-api.service';
import { ActivityEvent } from '../../../../../core/school.model';
import { SessionService } from '../../../../../core/session.service';
import { formatInstant } from '../../../../../shared/dates.utils';
import { UI } from '../../../../../shared/ui.imports';
import { loader } from '../../../../../shared/loader.utils';

/** Actions shown in red: someone may be trying to get in, or data left the school. */
const WATCH = new Set([
  'login_failed',
  'two_factor_failed',
  'backup_downloaded',
  'mail_changed',
  'personal_data_deleted',
]);

/**
 * Settings > System > Activity: logins, failed logins and the changes that
 * could hand the school's data to someone else, newest first, with the
 * address they came from.
 */
@Component({
  selector: 'app-activity-card',
  imports: [UI],
  templateUrl: './activity-card.component.html',
  styleUrl: './activity-card.component.scss',
})
export class ActivityCardComponent {
  private readonly api = inject(SystemApiService);
  private readonly language = inject(LanguageService);
  private readonly session = inject(SessionService);
  private readonly translate = inject(TranslateService);

  protected readonly events = loader(
    () => true,
    () => this.api.activity(),
  );
  /** The first lines; the rest one click away. */
  protected readonly showAll = signal(false);
  protected readonly first = 10;

  protected when(iso: string): string {
    const zone =
      this.session.school()?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    return formatInstant(iso, this.language.current(), zone);
  }

  /** Who did it: a person, "someone" for a login that failed, or the app for what a rule of the school does by itself. */
  protected actor(e: ActivityEvent): string {
    const nobody = e.action === 'former_students_deleted' ? 'app' : 'someone';
    return e.user ?? this.translate.instant(`settings.activity.${nobody}`);
  }

  /**
   * A login says by itself that it was with a code, and deleted data whether
   * it was a student's, a teacher's or a manager's (never whose); the other
   * details are names.
   */
  protected detail(e: ActivityEvent): string | null {
    if (e.action === 'login' && e.detail === 'two_factor')
      return this.translate.instant('settings.activity.withTwoFactor');
    if (e.action === 'personal_data_deleted' && e.detail)
      return this.translate.instant(`settings.activity.erased.${e.detail}`);
    return e.detail;
  }

  protected watch(e: ActivityEvent): boolean {
    return WATCH.has(e.action);
  }
}
