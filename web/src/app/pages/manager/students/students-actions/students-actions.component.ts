import { Component, computed, inject, input, output } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { StudentsApiService } from '../../../../core/students-api.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { Student, Term } from '../../../../core/school.model';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { downloadCsv, toCsv } from '../../../../shared/csv.utils';
import { DialogService } from '../../../../shared/dialog.service';
import { countKey } from '../../../../shared/labels.utils';
import { chunk } from '../../../../shared/lists.utils';
import { RenewalRemindersService } from '../../../../shared/renewal-reminders.service';
import { UI } from '../../../../shared/ui.imports';
import { DisciplineBadge } from '../discipline-badges/discipline-badges.utils';
import { invitable, remindable, studentsCsv, uninvited } from './students-actions.utils';

/** Students per call: what the endpoint takes at once. */
const INVITATIONS_PER_CALL = 20;

/**
 * What a manager can do with the students in the list: the ones ticked, or
 * every one the filters show when none is. Email a reminder to sign up for
 * the list's term (to those with no class in it), invite those nobody has
 * invited yet, send the invitation again (to those with no password yet), or download them as a spreadsheet.
 */
@Component({
  selector: 'app-students-actions',
  imports: [UI],
  host: { class: 'flex flex-wrap items-center gap-2' },
  templateUrl: './students-actions.component.html',
  styleUrl: './students-actions.component.scss',
})
export class StudentsActionsComponent {
  private readonly api = inject(StudentsApiService);
  private readonly reminders = inject(RenewalRemindersService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);

  /** The students ticked. */
  readonly selected = input<Student[]>([]);
  /** Every student the filters show. */
  readonly shown = input.required<Student[]>();
  /** The term of the list's figures. */
  readonly term = input<Term | null>(null);
  readonly previousTerm = input<string | null>(null);
  readonly badges = input<Map<number, DisciplineBadge>>(new Map());

  /** Untick everyone. */
  readonly cleared = output<void>();
  /** Invitations went out: the list is out of date. */
  readonly changed = output<void>();

  protected readonly targets = computed(() =>
    this.selected().length ? this.selected() : this.shown(),
  );
  /** Reminders make no sense for a term that is over. */
  protected readonly remind = computed(() => {
    const term = this.term();
    return term && term.ends_on >= this.clock.today() ? remindable(this.targets()) : [];
  });
  protected readonly invite = computed(() => uninvited(this.targets()));
  protected readonly reinvite = computed(() => invitable(this.targets()));
  protected readonly countKey = countKey;
  protected readonly inviting = actionRunner(() => this.changed.emit());

  async sendReminders(): Promise<void> {
    const ids = this.remind().map((s) => s.id);
    if (await this.reminders.send(this.term()!, ids)) this.cleared.emit();
  }

  /** The first invitation to those never invited, or (again) another to those who have not used theirs. */
  async sendInvitations(again: boolean): Promise<void> {
    const ids = (again ? this.reinvite() : this.invite()).map((s) => s.id);
    const title = countKey(
      again ? 'students.resend.title' : 'students.inviteAll.title',
      ids.length,
    );
    const ok = await confirm(this.dialogs, {
      title: this.translate.instant(title, { n: ids.length }),
      message: 'students.resend.message',
      confirm: again ? 'students.resendInvite' : 'students.sendInvitation',
      tone: 'default',
    });
    if (!ok) return;
    await this.inviting.run(async () => {
      let sent = 0;
      for (const part of chunk(ids, INVITATIONS_PER_CALL)) {
        sent += (await this.api.inviteMany(part)).sent;
      }
      this.notify.success(countKey('students.resend.sent', sent), { n: sent });
      this.cleared.emit();
    });
  }

  exportCsv(): void {
    const t = (key: string, params?: Record<string, unknown>) =>
      this.translate.instant(key, params);
    const rows = studentsCsv(this.targets(), this.badges(), t, this.previousTerm());
    const term = (this.term()?.name ?? '').replace(/[^\p{L}\p{N}]+/gu, '-');
    downloadCsv(`students${term ? '-' + term : ''}.csv`, toCsv(rows, this.language.current()));
  }
}
