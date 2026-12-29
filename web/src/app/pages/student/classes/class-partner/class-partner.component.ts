import { Component, computed, inject, input } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { NotifyService } from '../../../../core/notify.service';
import { Enrolment, PartnerRequest } from '../../../../core/school.model';
import { StudentPartnersService } from '../../../../core/student-partners.service';
import { DialogService } from '../../../../shared/dialog.service';
import { openForm } from '../../../../shared/form-dialog/form-dialog.component';
import { classTitle } from '../../../../shared/labels.utils';
import { UI } from '../../../../shared/ui.imports';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { PartnerAnswersService } from '../../partner-asks/partner-answers.service';

/** What each state of a request tells the student who sent it. */
const STATES = {
  pending: 'partners.sentPending',
  accepted: 'partners.sentAccepted',
  declined: 'partners.sentDeclined',
  rejected: 'partners.sentRejected',
  expired: 'partners.sentExpired',
} as const;

/**
 * The partner in one of the student's classes: their name, or how the
 * request to be linked with someone is going, or a button to ask for one by
 * email, unless the school links partners itself. Classes without roles have
 * none.
 */
@Component({
  selector: 'app-class-partner',
  imports: [UI],
  host: { class: 'block text-sm' },
  templateUrl: './class-partner.component.html',
  styleUrl: './class-partner.component.scss',
})
export class ClassPartnerComponent {
  private readonly partners = inject(StudentPartnersService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);

  private readonly translate = inject(TranslateService);
  private readonly answers = inject(PartnerAnswersService);

  readonly enrolment = input.required<Enrolment>();
  /** False when no class is left to dance together: nobody can be asked any more. */
  readonly goesOn = input(true);

  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;
  protected readonly ready = this.partners.loaded;
  protected readonly states = STATES;
  protected readonly canAsk = computed(() => this.goesOn() && this.partners.canAsk());
  protected readonly request = computed(() => this.partners.sentFor(this.enrolment()));
  /** Someone who asked and got a yes: the school confirms it next. */
  protected readonly accepted = computed(() => this.partners.acceptedFor(this.enrolment()));

  protected async ask(): Promise<void> {
    const { dance_class_id, term_id, class: danceClass, term } = this.enrolment();
    const sent = await openForm(this.dialogs, {
      title: this.translate.instant('partners.askTitle', {
        class: classTitle(danceClass!),
        term: term!.name,
      }),
      fields: [
        {
          key: 'email',
          label: 'partners.askEmail',
          type: 'email',
          required: true,
          hint: 'partners.askHint',
        },
      ],
      submitLabel: 'partners.askSend',
      save: ({ email }: { email: string }) => this.partners.ask(dance_class_id, term_id, email),
    });
    if (sent) this.notify.success('partners.askSent');
  }

  /** They said yes, and change it to no before the school confirms it. */
  protected async takeBack(r: PartnerRequest): Promise<void> {
    if (!(await this.answers.sure(r))) return;
    const done = await this.action.run(
      () => this.partners.answer(r, false),
      'partners.youDeclined',
    );
    // The school may have confirmed it meanwhile.
    if (!done) await this.partners.refreshQuietly();
  }

  protected async clear(r: PartnerRequest): Promise<void> {
    await this.action.run(() => this.partners.clear(r));
  }
}
