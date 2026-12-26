import { Component, computed, inject, input, output } from '@angular/core';
import { LanguageService } from '../../../core/language.service';
import { ClassSession } from '../../../core/school.model';
import { Recap } from '../../../core/models/recap.model';
import { NotifyService } from '../../../core/notify.service';
import { RecapsApiService } from '../../../core/recaps-api.service';
import { SessionService } from '../../../core/session.service';
import { confirm } from '../../confirm-dialog/confirm-dialog.component';
import { formatDate } from '../../dates.utils';
import { DialogService } from '../../dialog.service';
import { openForm } from '../../form-dialog/form-dialog.component';
import { UI } from '../../ui.imports';
import { openRecap } from '../recap-dialog/recap-dialog.component';
import { RecapPlayerComponent } from '../recap-player/recap-player.component';
import { actionRunner } from '../../action-runner.utils';
import { classTitle } from '../../labels.utils';

/**
 * The recap on the page of a class date, for teachers and managers: a button
 * to add one once the class has ended, then the video with who added it,
 * until when it stays, and Replace, Edit note and Delete. Draws nothing for
 * dates that have none and can't get one.
 */
@Component({
  selector: 'app-session-recap',
  imports: [UI, RecapPlayerComponent],
  templateUrl: './session-recap.component.html',
  styleUrl: './session-recap.component.scss',
})
export class SessionRecapComponent {
  private readonly api = inject(RecapsApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialogs = inject(DialogService);
  private readonly language = inject(LanguageService);
  /** The public demo takes no videos. */
  protected readonly demo = inject(SessionService).demo;

  readonly session = input.required<Pick<ClassSession, 'id' | 'date' | 'class'>>();
  readonly recap = input<Recap | null>(null);
  readonly canAdd = input(false);
  /** Something changed: load the date again. */
  readonly changed = output<void>();

  private readonly action = actionRunner(() => this.changed.emit());
  protected readonly busy = this.action.busy;
  protected readonly lastDay = computed(() => {
    const day = this.recap()?.last_day;
    return day ? formatDate(day, this.language.current(), { day: 'numeric', month: 'long' }) : '';
  });

  protected async add(): Promise<void> {
    const s = this.session();
    const date = formatDate(s.date, this.language.current(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    const added = await openRecap(this.dialogs, {
      sessionId: s.id,
      label: `${classTitle(s.class)} · ${date}`,
      replacing: !!this.recap(),
      note: this.recap()?.note ?? null,
    });
    if (!added) return;
    this.notify.success('recaps.published');
    this.changed.emit();
  }

  protected async editNote(r: Recap): Promise<void> {
    const saved = await openForm(this.dialogs, {
      title: 'recaps.editNote',
      fields: [{ key: 'note', label: 'recaps.note', type: 'textarea', maxLength: 300 }],
      value: { note: r.note ?? '' },
      save: (v: { note: string }) => this.api.setNote(r.id, v.note.trim() || null),
    });
    if (!saved) return;
    this.notify.success('common.saved');
    this.changed.emit();
  }

  protected async remove(r: Recap): Promise<void> {
    const ok = await confirm(this.dialogs, {
      title: 'recaps.deleteTitle',
      message: 'recaps.deleteHelp',
    });
    if (!ok) return;
    await this.action.run(() => this.api.remove(r.id), 'common.deleted');
  }
}
