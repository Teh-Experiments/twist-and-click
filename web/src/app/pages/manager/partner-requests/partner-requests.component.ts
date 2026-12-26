import { Component, computed, inject, input, output, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { CouplesApiService } from '../../../core/couples-api.service';
import { LanguageService } from '../../../core/language.service';
import { DanceRole, PartnerRequestToApprove } from '../../../core/school.model';
import { confirm } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../shared/dialog.service';
import { SelectComponent } from '../../../shared/forms/select/select.component';
import { keyedOptions } from '../../../shared/forms/select/select.utils';
import { ROLES, weeklyStart } from '../../../shared/labels.utils';
import { rolesFit } from '../../../shared/partners/partners.utils';
import { UI } from '../../../shared/ui.imports';
import { loader } from '../../../shared/loader.utils';
import { actionRunner } from '../../../shared/action-runner.utils';

/**
 * Students' requests to be partners in a class, above the classes in
 * Enrolments and on Today: approving one links the two and enrols a partner
 * who is not in the class yet. The ones both agreed on come first. Shows
 * nothing when there are none.
 */
@Component({
  selector: 'app-partner-requests',
  imports: [UI, SelectComponent],
  host: { class: '@container block' },
  templateUrl: './partner-requests.component.html',
  styleUrl: './partner-requests.component.scss',
})
export class PartnerRequestsComponent {
  private readonly api = inject(CouplesApiService);
  private readonly language = inject(LanguageService);
  private readonly dialogs = inject(DialogService);
  private readonly translate = inject(TranslateService);

  /** Rows shown before "Show more"; all of them if not given. */
  readonly rowsShown = input<number>();
  /** Emitted after approving or declining one: the class may have a new couple, or a new student. */
  readonly answered = output<void>();

  protected readonly requests = loader(
    () => true,
    async () => (await this.api.requests()).data,
  );
  private readonly action = actionRunner(() => this.requests.reload());
  protected readonly busy = this.action.busy;
  /** The role picked for a partner to enrol, by request; the one that goes with the student's if none. */
  private readonly picked = signal<Record<number, DanceRole>>({});

  protected readonly rows = computed(() => {
    return (this.requests.value() ?? []).map((r) => ({
      r,
      when: `${weeklyStart(r.class, this.language.current())} · ${r.term.name}`,
      role: this.picked()[r.id] ?? r.partner_role,
      /** Only for a partner who is not in the class yet. */
      roles:
        r.partner && !r.partner_in_class
          ? keyedOptions(
              ROLES.filter((x) => rolesFit(x, r.role)),
              'roles.',
            )
          : null,
    }));
  });

  protected readonly all = signal(false);
  protected readonly shown = computed(() =>
    this.all() ? this.rows() : this.rows().slice(0, this.rowsShown()),
  );
  /** How many the button shows or hides. */
  protected readonly hidden = computed(() =>
    Math.max(0, this.rows().length - (this.rowsShown() ?? Infinity)),
  );

  protected pickRole(id: number, role: DanceRole): void {
    this.picked.update((p) => ({ ...p, [id]: role }));
  }

  /** Without the partner's answer yet, only after saying so. */
  protected async approve(r: PartnerRequestToApprove, role: DanceRole | null): Promise<void> {
    if (r.status !== 'accepted') {
      const sure = await confirm(this.dialogs, {
        title: this.translate.instant('partners.approveEarlyTitle', { name: r.partner!.name }),
        message: 'partners.approveEarlyHelp',
        confirm: 'partners.approveEarly',
      });
      if (!sure) return;
    }
    const done = await this.action.run(() => this.api.approve(r.id, role), 'partners.approved');
    if (done) this.answered.emit();
  }

  /** Who asked hears of it, and the partner too, so never with a slip of the finger. */
  protected async reject(r: PartnerRequestToApprove): Promise<void> {
    const names = { one: r.student.name, other: r.partner?.name ?? r.partner_email };
    const sure = await confirm(this.dialogs, {
      title: this.translate.instant('partners.rejectTitle', names),
      message: r.partner
        ? 'partners.rejectHelp'
        : this.translate.instant('partners.rejectHelpOne', { name: r.student.name }),
      confirm: 'partners.decline',
      tone: 'danger',
    });
    if (!sure) return;
    const done = await this.action.run(() => this.api.reject(r.id), 'partners.rejected');
    if (done) this.answered.emit();
  }
}
