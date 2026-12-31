import { Component, computed, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { LanguageService } from '../../../../core/language.service';
import { errorMessage } from '../../../../core/notify.service';
import { CancellationEmails, CoverStudent, SessionDetail } from '../../../../core/school.model';
import { SessionDatesApiService } from '../../../../core/session-dates-api.service';
import { formatDate } from '../../../../shared/dates.utils';
import {
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { loader } from '../../../../shared/loader.utils';
import { countKey } from '../../../../shared/labels.utils';
import { UI } from '../../../../shared/ui.imports';
import { coverGroups } from './cover-dialog.utils';
import { TellBoxComponent } from '../../../../shared/forms/tell-box/tell-box.component';

/**
 * Fills the role a date is short of by hand: the students who suit the class
 * first, then the rest with the reason they don't, and those who can't be
 * there. Closes with the server's answer once someone is added.
 */
@Component({
  selector: 'app-cover-dialog',
  // The dialog frame spaces its direct children; this host is its only child.
  host: { class: 'flex min-w-0 flex-col gap-6' },
  imports: [UI, FORM, HlmDialogImports, HlmInputGroupImports, TellBoxComponent],
  templateUrl: './cover-dialog.component.html',
  styleUrl: './cover-dialog.component.scss',
})
export class CoverDialogComponent {
  protected readonly session = injectDialogData<SessionDetail>();
  protected readonly ref = injectDialogRef<{ emails: CancellationEmails | null }>();
  protected readonly held = holdDialogWhile(() => this.busy());
  private readonly api = inject(SessionDatesApiService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  protected readonly options = loader(() => this.api.coverOptions(this.session.id));
  protected readonly search = signal('');
  protected readonly everyone = signal(false);
  protected readonly chosen = signal<CoverStudent | null>(null);
  protected readonly notify = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly countKey = countKey;

  protected readonly when = computed(() =>
    formatDate(this.session.date, this.language.current(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    }),
  );
  protected readonly groups = computed(() =>
    coverGroups(this.options.value()?.students ?? [], this.search(), this.everyone()),
  );
  /** Only those who suit the class show at first, when there are any. */
  protected readonly canFold = computed(() => {
    const good = this.options.value()?.students.filter((s) => s.fit === 'good').length;
    return !this.search().trim() && !!good && good < this.options.value()!.students.length;
  });

  /** "Advanced · Follower · other role". */
  protected about(s: CoverStudent): string {
    const t = (key: string) => this.translate.instant(key) as string;
    return [
      ...(s.level ? [s.level] : []),
      ...(s.roles.length === 2 ? ['both'] : s.roles).map((r) => t('roles.' + r)),
      ...s.reasons.map((r) => t('spots.hand.reason.' + r)),
    ].join(' · ');
  }

  protected async save(): Promise<void> {
    const student = this.chosen();
    if (!student) return;
    this.busy.set(true);
    this.error.set('');
    try {
      this.ref.close(await this.api.cover(this.session.id, student.id, this.notify()));
    } catch (err) {
      this.error.set(errorMessage(err, this.translate));
    } finally {
      this.busy.set(false);
    }
  }
}
