import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { EngagementApiService } from '../../../../core/engagement-api.service';
import { LanguageService } from '../../../../core/language.service';
import { DriftReason, DriftingStudent } from '../../../../core/models/engagement.model';
import { NotifyService } from '../../../../core/notify.service';
import { formatDate } from '../../../../shared/dates.utils';
import { driftText } from '../../../../shared/drift-reason.utils';
import { countKey } from '../../../../shared/labels.utils';
import { UI } from '../../../../shared/ui.imports';
import { loader } from '../../../../shared/loader.utils';

/** Students listed before the rest fold away. */
const SHOWN = 5;

const ICONS: Record<DriftReason['kind'], string> = {
  missed_row: 'iconoirCalendarXmark',
  falling: 'iconoirGraphDown',
  not_renewed: 'iconoirRepeat',
  not_back: 'iconoirUserXmark',
};

/**
 * On the manager's Today: students who may be drifting away (classes missed
 * in a row, attendance falling, not in the next term, not back this term),
 * so the school can get in touch before they quit. "I got in touch" takes
 * a student off the list for a month. Drawn only when someone is on it.
 */
@Component({
  selector: 'app-drifting-card',
  imports: [UI, RouterLink],
  templateUrl: './drifting-card.component.html',
  styleUrl: './drifting-card.component.scss',
})
export class DriftingCardComponent {
  private readonly api = inject(EngagementApiService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  protected readonly list = loader(() => this.api.drifting());
  protected readonly all = signal(false);
  protected readonly busy = signal<number | null>(null);
  protected readonly countKey = countKey;

  protected readonly rows = computed(() => {
    this.language.follow();
    const data = this.list.value()?.data ?? [];
    return (this.all() ? data : data.slice(0, SHOWN)).map((s) => ({
      ...s,
      icon: ICONS[s.reasons[0].kind],
      why: s.reasons.map((r) => this.reason(r)).join(' · '),
      last: this.lastDanced(s),
    }));
  });
  protected readonly first = SHOWN;

  private reason(r: DriftReason): string {
    const { key, params } = driftText(r);
    return this.translate.instant(key, params) as string;
  }

  private lastDanced(s: DriftingStudent): string {
    if (!s.last_danced) return this.translate.instant('drifting.noClassLately') as string;
    const date = formatDate(s.last_danced, this.language.current(), {
      day: 'numeric',
      month: 'short',
    });
    return this.translate.instant('drifting.lastDanced', { date }) as string;
  }

  /** Pressed by mistake: back on the list. */
  private async undo(s: DriftingStudent): Promise<void> {
    try {
      await this.api.reachedOut(s.id, false);
      await this.list.reload();
    } catch (err) {
      this.notify.error(err);
    }
  }

  /** A manager got in touch: off the list for a month. */
  protected async reachedOut(s: DriftingStudent): Promise<void> {
    this.busy.set(s.id);
    try {
      await this.api.reachedOut(s.id, true);
      this.list.value.update((l) =>
        l ? { data: l.data.filter((x) => x.id !== s.id), reached_out: l.reached_out + 1 } : l,
      );
      this.notify.undoable('drifting.done', { name: s.name }, () => this.undo(s));
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busy.set(null);
    }
  }
}
