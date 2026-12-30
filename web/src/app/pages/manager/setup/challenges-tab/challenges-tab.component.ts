import { Component, computed, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { EngagementApiService } from '../../../../core/engagement-api.service';
import { LanguageService } from '../../../../core/language.service';
import { Challenge, ChallengeInput } from '../../../../core/models/engagement.model';
import { NotifyService } from '../../../../core/notify.service';
import { ClassesApiService } from '../../../../core/classes-api.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { formatDate } from '../../../../shared/dates.utils';
import { DialogService } from '../../../../shared/dialog.service';
import {
  FORM_REMOVE,
  FormDialogField,
  openForm,
} from '../../../../shared/form-dialog/form-dialog.component';
import { UI } from '../../../../shared/ui.imports';
import { MeterComponent } from '../../../../shared/ui/meter/meter.component';
import { loader } from '../../../../shared/loader.utils';
import { countKey, classLabel } from '../../../../shared/labels.utils';

type ChallengeForm = Omit<ChallengeInput, 'dance_class_id'> & { dance_class_id: number | null };

/**
 * School > Challenges: goals the whole school, or one class, reaches
 * together, such as "1,000 classes in January". Students see the total and
 * their own part on their Home and Progress; nobody is ranked.
 */
@Component({
  selector: 'app-challenges-tab',
  imports: [UI, MeterComponent],
  host: { class: 'flex flex-col gap-6' },
  templateUrl: './challenges-tab.component.html',
  styleUrl: './challenges-tab.component.scss',
})
export class ChallengesTabComponent {
  protected readonly countKey = countKey;
  private readonly api = inject(EngagementApiService);
  private readonly school = inject(ClassesApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  private readonly today = inject(SchoolClockService).today;
  /** One dialog at a time: the second click of a double click comes before the first dialog has opened. */
  private readonly opening = actionRunner();

  protected readonly list = loader(
    () => true,
    async () => (await this.api.challenges()).data,
  );

  protected readonly rows = computed(() => {
    const lang = this.language.current();
    const day = (d: string) => formatDate(d, lang, { day: 'numeric', month: 'short' });
    return (this.list.value() ?? []).map((c) => ({
      c,
      dates: `${day(c.starts_on)} – ${day(c.ends_on)}`,
      done: c.total >= c.target,
    }));
  });

  private async fields(): Promise<FormDialogField[]> {
    const classes = (await this.school.classes())
      .filter((c) => c.active)
      .map((c) => ({
        value: c.id,
        label: classLabel(c, this.language.current()),
      }));
    return [
      {
        key: 'title',
        label: 'challenges.name',
        type: 'text',
        required: true,
        hint: 'challenges.nameHint',
      },
      {
        key: 'target',
        label: 'challenges.target',
        type: 'number',
        required: true,
        hint: 'challenges.targetHint',
      },
      { key: 'starts_on', label: 'setup.from', type: 'date', required: true },
      { key: 'ends_on', label: 'setup.to', type: 'date', required: true },
      {
        key: 'dance_class_id',
        label: 'challenges.who',
        type: 'select',
        options: [
          { value: null, label: this.translate.instant('challenges.wholeSchool') as string },
          ...classes,
        ],
      },
    ];
  }

  private body(v: ChallengeForm): ChallengeInput {
    return {
      ...v,
      target: Number(v.target),
      dance_class_id: v.dance_class_id === null ? null : Number(v.dance_class_id),
    };
  }

  async add(): Promise<void> {
    await this.opening.run(async () => {
      const fields = await this.fields();
      const done = await openForm(this.dialogs, {
        title: 'challenges.add',
        fields,
        value: { starts_on: this.today(), dance_class_id: null },
        save: (v: ChallengeForm) => this.api.createChallenge(this.body(v)),
      });
      if (done) await this.reload('common.saved');
    });
  }

  async edit(c: Challenge): Promise<void> {
    await this.opening.run(async () => {
      const fields = await this.fields();
      const done = await openForm(this.dialogs, {
        title: 'challenges.edit',
        fields,
        value: { ...c, dance_class_id: c.class?.id ?? null },
        save: (v: ChallengeForm) => this.api.updateChallenge(c.id, this.body(v)),
        removeLabel: 'common.delete',
      });
      if (done === FORM_REMOVE) {
        const sure = await confirm(this.dialogs, {
          title: 'challenges.deleteConfirm',
          message: 'challenges.deleteHelp',
          confirm: 'common.delete',
          tone: 'danger',
        });
        if (!sure) return;
        await this.api.removeChallenge(c.id);
        await this.reload('common.deleted');
      } else if (done) await this.reload('common.saved');
    });
  }

  private async reload(done: string): Promise<void> {
    this.notify.success(done);
    await this.list.reload();
  }
}
