import { Component, computed, inject, input } from '@angular/core';
import { BadgesApiService } from '../../../../../core/badges-api.service';
import { NotifyService } from '../../../../../core/notify.service';
import { BadgeWallComponent } from '../../../../../shared/achievements/badge-wall/badge-wall.component';
import { boardOf, SCHOOL_ICON } from '../../../../../shared/achievements/badge.utils';
import { DialogService } from '../../../../../shared/dialog.service';
import { countKey } from '../../../../../shared/labels.utils';
import { openForm } from '../../../../../shared/form-dialog/form-dialog.component';
import { loader } from '../../../../../shared/loader.utils';
import { UI } from '../../../../../shared/ui.imports';

/**
 * A student's badges, for managers: the same list the student sees (also
 * when the student chose to hide theirs), and a button to hand them one of
 * the school's own badges. Nothing when the school has achievements off.
 */
@Component({
  selector: 'app-student-badges',
  imports: [UI, BadgeWallComponent],
  host: { class: 'block empty:hidden' },
  templateUrl: './student-badges.component.html',
  styleUrl: './student-badges.component.scss',
})
export class StudentBadgesComponent {
  private readonly api = inject(BadgesApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);

  readonly studentId = input.required<number>();
  protected readonly countKey = countKey;
  protected readonly badges = loader(
    () => this.studentId(),
    (id) => this.api.ofStudent(id),
  );
  protected readonly board = computed(() => boardOf(this.badges.value() ?? null));

  /** Hand them one of the school's badges, with an optional note. */
  async award(): Promise<void> {
    let badges;
    try {
      badges = (await this.api.list()).badges;
    } catch (err) {
      return this.notify.error(err);
    }
    if (!badges.length) return this.notify.error(null, 'badges.manage.noneYet');
    const id = this.studentId();
    const done = await openForm(this.dialogs, {
      title: 'badges.manage.give',
      fields: [
        {
          key: 'badge_id',
          label: 'badges.manage.badge',
          type: 'select',
          required: true,
          options: badges.map((b) => ({
            value: b.id,
            label: b.name,
            icon: SCHOOL_ICON[b.icon] ?? 'iconoirStar',
            tone: b.tone,
          })),
        },
        { key: 'note', label: 'badges.manage.note', type: 'text', hint: 'badges.manage.noteHint' },
      ],
      value: { badge_id: badges[0].id },
      save: (v: { badge_id: number; note: string | null }) =>
        this.api.award(Number(v.badge_id), { student_ids: [id], note: v.note || null }),
    });
    if (!done) return;
    this.notify.success('badges.manage.given');
    await this.badges.reload();
  }
}
