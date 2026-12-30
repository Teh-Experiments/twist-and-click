import { Component, computed, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import {
  BadgesApiService,
  SchoolBadgeInput,
  SchoolBadgeList,
} from '../../../../core/badges-api.service';
import { LanguageService } from '../../../../core/language.service';
import { SchoolBadge, SchoolBadgeAward } from '../../../../core/models/achievements.model';
import { NotifyService } from '../../../../core/notify.service';
import { ClassesApiService } from '../../../../core/classes-api.service';
import { StudentsApiService } from '../../../../core/students-api.service';
import { BadgeComponent } from '../../../../shared/achievements/badge/badge.component';
import { SCHOOL_ICON } from '../../../../shared/achievements/badge.utils';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { formatDate } from '../../../../shared/dates.utils';
import { DialogService } from '../../../../shared/dialog.service';
import {
  FORM_REMOVE,
  FormDialogField,
  openForm,
} from '../../../../shared/form-dialog/form-dialog.component';
import { classLabel, countKey } from '../../../../shared/labels.utils';
import { UI } from '../../../../shared/ui.imports';
import { loader } from '../../../../shared/loader.utils';

const EMPTY: SchoolBadgeList = {
  figures: { enabled: true, students: 0, earned_lately: 0, on_a_run: 0 },
  icons: [],
  tones: [],
  badges: [],
};
const NOTE: FormDialogField = {
  key: 'note',
  label: 'badges.manage.note',
  type: 'text',
  hint: 'badges.manage.noteHint',
};

/**
 * School > Badges: the school's own badges (student of the month, festival
 * crew...). Managers make them and hand them to one student or a whole
 * class, with an optional note; an award given by mistake can be taken
 * back. Above, two figures on how the app's badges are doing.
 */
@Component({
  selector: 'app-badges-tab',
  imports: [UI, BadgeComponent],
  host: { class: 'flex flex-col gap-6' },
  templateUrl: './badges-tab.component.html',
  styleUrl: './badges-tab.component.scss',
})
export class BadgesTabComponent {
  private readonly api = inject(BadgesApiService);
  private readonly classesApi = inject(ClassesApiService);
  private readonly studentsApi = inject(StudentsApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly action = actionRunner(() => this.loaded.reload());
  /** One dialog at a time: the second click of a double click comes before the first dialog has opened. */
  private readonly opening = actionRunner();
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  protected readonly loaded = loader(
    () => true,
    () => this.load(),
  );
  protected readonly list = computed<SchoolBadgeList>(() => this.loaded.value() ?? EMPTY);
  /** Every award of the badges opened with "Show more", by badge id. */
  private readonly opened = signal<ReadonlyMap<number, SchoolBadgeAward[]>>(new Map());
  protected readonly icons = SCHOOL_ICON;
  protected readonly countKey = countKey;

  protected readonly rows = computed(() => {
    const lang = this.language.current();
    const opened = this.opened();
    return this.list().badges.map((badge) => {
      const awards = opened.get(badge.id) ?? badge.awards;
      return {
        badge,
        awards: awards.map((a) => ({
          ...a,
          when: formatDate(a.awarded_on, lang, { day: 'numeric', month: 'short' }),
        })),
        more: Math.max(0, badge.awards_count - awards.length),
      };
    });
  });

  private async load(): Promise<SchoolBadgeList> {
    const list = await this.api.list();
    // Badges left open stay open, with their awards as they are now.
    const ids = [...this.opened().keys()].filter((id) => list.badges.some((b) => b.id === id));
    const awards = await Promise.all(ids.map((id) => this.api.awards(id)));
    this.opened.set(new Map(ids.map((id, i) => [id, awards[i].data])));
    return list;
  }

  protected async showAll(badge: SchoolBadge): Promise<void> {
    try {
      const res = await this.api.awards(badge.id);
      this.opened.update((m) => new Map(m).set(badge.id, res.data));
    } catch (err) {
      this.notify.error(err);
    }
  }

  private fields(): FormDialogField[] {
    const t = (key: string) => this.translate.instant(key) as string;
    const { icons, tones } = this.list();
    return [
      { key: 'name', label: 'setup.name', type: 'text', required: true },
      {
        key: 'description',
        label: 'badges.manage.description',
        type: 'text',
        hint: 'badges.manage.descriptionHint',
      },
      {
        key: 'icon',
        label: 'badges.manage.icon',
        type: 'select',
        required: true,
        // Each drawing shows beside its name, so it can be picked by looking at it.
        options: icons.map((value) => ({
          value,
          label: t(`badges.icons.${value}`),
          icon: SCHOOL_ICON[value] ?? 'iconoirStar',
        })),
      },
      {
        key: 'tone',
        label: 'badges.manage.tone',
        type: 'select',
        required: true,
        options: tones.map((value) => ({ value, label: t(`badges.tones.${value}`), tone: value })),
      },
    ];
  }

  async add(): Promise<void> {
    const { icons, tones } = this.list();
    const done = await openForm(this.dialogs, {
      title: 'badges.manage.add',
      fields: this.fields(),
      value: { icon: icons[0], tone: tones[0] },
      save: (v: SchoolBadgeInput) => this.api.create({ ...v, description: v.description || null }),
    });
    if (done) await this.reload('common.saved');
  }

  /** Change a badge, or delete it (which takes it from everyone who has it). */
  async edit(badge: SchoolBadge): Promise<void> {
    const done = await openForm(this.dialogs, {
      title: 'badges.manage.edit',
      fields: this.fields(),
      value: badge,
      save: (v: SchoolBadgeInput) =>
        this.api.update(badge.id, { ...v, description: v.description || null }),
      removeLabel: 'common.delete',
    });
    if (done === FORM_REMOVE) {
      const sure = await confirm(this.dialogs, {
        title: 'badges.manage.deleteConfirm',
        message: 'badges.manage.deleteHelp',
        confirm: 'common.delete',
        tone: 'danger',
      });
      if (sure) await this.action.run(() => this.api.remove(badge.id), 'common.deleted');
    } else if (done) await this.reload('common.saved');
  }

  /** Hand the badge to everyone in a class right now, or to one student. */
  async give(badge: SchoolBadge, to: 'class' | 'student'): Promise<void> {
    await this.opening.run(async () => {
      const options = to === 'class' ? await this.classes() : await this.students();
      if (!options.length) return this.notify.error(null, `badges.manage.none.${to}`);
      const result = await openForm(this.dialogs, {
        title: `badges.manage.giveTo.${to}`,
        fields: [
          { key: 'to', label: `badges.manage.${to}`, type: 'select', required: true, options },
          NOTE,
        ],
        value: { to: options[0].value },
        save: (v: { to: number; note: string | null }) =>
          this.api.award(badge.id, {
            ...(to === 'class' ? { class_id: Number(v.to) } : { student_ids: [Number(v.to)] }),
            note: v.note || null,
          }),
      });
      if (!result) return;
      const n = result.awarded;
      if (n === 0) this.notify.error(null, 'badges.manage.nobody');
      await this.reload(n === 0 ? null : 'badges.manage.given');
    });
  }

  private async classes(): Promise<{ value: number; label: string }[]> {
    return (await this.classesApi.classes())
      .filter((c) => c.active)
      .map((c) => ({
        value: c.id,
        label: classLabel(c, this.language.current()),
      }));
  }

  private async students(): Promise<{ value: number; label: string }[]> {
    return (await this.studentsApi.students()).data
      .filter((s) => s.active)
      .map((s) => ({ value: s.id, label: s.name }));
  }

  /** Take back one award, for example one given by mistake. */
  async takeBack(badge: SchoolBadge, award: SchoolBadge['awards'][number]): Promise<void> {
    const sure = await confirm(this.dialogs, {
      title: 'badges.manage.takeBackConfirm',
      message: this.translate.instant('badges.manage.takeBackHelp', {
        badge: badge.name,
        name: award.student.name,
      }) as string,
      confirm: 'badges.manage.takeBack',
      tone: 'danger',
    });
    if (sure) await this.action.run(() => this.api.removeAward(award.id), 'common.saved');
  }

  private async reload(done: string | null): Promise<void> {
    if (done) this.notify.success(done);
    await this.loaded.reload();
  }
}
