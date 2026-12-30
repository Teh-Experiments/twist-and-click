import { Component, computed, inject, input } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { HlmAccordionImports } from '@spartan-ng/helm/accordion';
import { SchoolClockService } from '../../../core/school-clock.service';
import { LanguageService } from '../../../core/language.service';
import { StudentApiService } from '../../../core/student-api.service';
import { AvailableSpot, ClassSession, MySpot, OpenSpotCount } from '../../../core/school.model';
import { StudentSpotsService } from '../../../core/student-spots.service';
import { formatDate } from '../../../shared/dates.utils';
import { disciplineTint } from '../../../shared/discipline-colour.utils';
import { hasStarted } from '../../../shared/sessions/session-status.utils';
import { STAGE, UI } from '../../../shared/ui.imports';
import { SessionActionsService } from '../session-actions/session-actions.service';
import { SpotAlertsComponent } from './spot-alerts/spot-alerts.component';
import { loader } from '../../../shared/loader.utils';

/**
 * Spots the student can take now (soonest first), the ones they took, the
 * classes they want to hear about, then how it works. A notification brings
 * them with the date it was about, to say so when someone else was faster.
 */
@Component({
  selector: 'app-student-spots-page',
  imports: [UI, STAGE, HlmAccordionImports, SpotAlertsComponent],
  templateUrl: './student-spots.component.html',
  styleUrl: './student-spots.component.scss',
})
export class StudentSpotsComponent {
  private readonly api = inject(StudentApiService);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly store = inject(StudentSpotsService);
  protected readonly actions = inject(SessionActionsService);

  /** ?session= in the address: the date a notification was about. */
  readonly session = input<string>();
  /** Its spot is neither free nor theirs any more. */
  protected readonly gone = computed(() => {
    const id = Number(this.session());
    if (!id || this.loaded.loading() || !this.loaded.value() || !this.enabled()) return false;
    return (
      !this.available().some((s) => s.id === id) && !this.mine().some((m) => m.session.id === id)
    );
  });

  /** Asked again when another notification changes the date in the address. */
  protected readonly loaded = loader(
    () => this.session(),
    async () => {
      const res = await this.api.spots();
      // Keep the tab badge and the Home banner in step.
      this.store.available.set(res.enabled ? res.available : []);
      return res;
    },
    { keep: true, whenBack: true },
  );
  protected readonly enabled = computed(() => this.loaded.value()?.enabled ?? true);
  protected readonly available = computed<AvailableSpot[]>(
    () => this.loaded.value()?.available ?? [],
  );
  /** Why nothing is offered to them, when it is a pause: the text and its dates. */
  protected readonly pause = computed(() => {
    const p = this.loaded.value()?.pause;
    if (!p) return null;
    const day = (iso: string) =>
      formatDate(iso, this.language.current(), { day: 'numeric', month: 'long' });
    return {
      key: p.ends_on ? 'spots.paused.until' : 'spots.paused.open',
      from: day(p.starts_on),
      to: p.ends_on ? day(p.ends_on) : '',
    };
  });
  protected readonly mine = computed<MySpot[]>(() => this.loaded.value()?.mine ?? []);

  private readonly clock = inject(SchoolClockService);
  /** Going on: too late to give it back. */
  protected started(s: ClassSession): boolean {
    return hasStarted(s, this.clock.now());
  }

  protected day(s: ClassSession): string {
    return formatDate(s.date, this.language.current(), {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    });
  }

  protected weekday(iso: string): string {
    return formatDate(iso, this.language.current(), { weekday: 'short' }).replace('.', '');
  }

  protected dayNumber(iso: string): string {
    return formatDate(iso, this.language.current(), { day: 'numeric' });
  }

  protected tint(s: ClassSession): string {
    return disciplineTint(s.class.discipline);
  }

  protected roleName(role: string): string {
    return this.translate.instant('roles.' + role);
  }

  protected openLabel(open: OpenSpotCount): string {
    return this.translate.instant(open.count === 1 ? 'spots.openOne' : 'spots.open', {
      n: open.count,
      role: this.roleName(open.role),
    });
  }

  async take(s: AvailableSpot): Promise<void> {
    if (await this.actions.take(s)) await this.loaded.reload();
  }

  async release(m: MySpot): Promise<void> {
    if (await this.actions.release(m.session)) await this.loaded.reload();
  }
}
