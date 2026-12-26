import { Component, computed, inject } from '@angular/core';
import { LanguageService } from '../../../core/language.service';
import { PartnerRequest } from '../../../core/school.model';
import { StudentPartnersService } from '../../../core/student-partners.service';
import { UI } from '../../../shared/ui.imports';
import { actionRunner } from '../../../shared/action-runner.utils';
import { weeklyStart } from '../../../shared/labels.utils';
import { PartnerAnswersService } from './partner-answers.service';

/**
 * Students who ask to be this one's partner in a class, with yes and no, and
 * the ones already accepted that wait for the school, which can still become
 * a no, and their own that ended with the term. Nothing without any.
 */
@Component({
  selector: 'app-partner-asks',
  imports: [UI],
  host: { class: 'block' },
  templateUrl: './partner-asks.component.html',
  styleUrl: './partner-asks.component.scss',
})
export class PartnerAsksComponent {
  protected readonly partners = inject(StudentPartnersService);
  private readonly language = inject(LanguageService);

  private readonly answers = inject(PartnerAnswersService);

  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;
  /** Their own that nobody confirmed before the term ended: no class shows them any more. */
  protected readonly expired = computed(() =>
    this.partners.sent().filter((r) => r.status === 'expired'),
  );
  protected readonly rows = computed(() => {
    return this.partners.received().map((r) => ({
      r,
      when: `${weeklyStart(r.class, this.language.current())} · ${r.term.name}`,
    }));
  });

  protected async answer(r: PartnerRequest, accept: boolean): Promise<void> {
    const done = await this.action.run(
      () => this.partners.answer(r, accept),
      accept ? 'partners.youAccepted' : 'partners.youDeclined',
    );
    if (!done) await this.partners.refreshQuietly();
  }

  /** They said yes, and change it to no before the school confirms it. */
  protected async takeBack(r: PartnerRequest): Promise<void> {
    if (await this.answers.sure(r)) await this.answer(r, false);
  }

  protected async hide(r: PartnerRequest): Promise<void> {
    await this.action.run(() => this.partners.clear(r));
  }
}
