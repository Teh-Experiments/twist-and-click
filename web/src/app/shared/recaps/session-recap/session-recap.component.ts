import { Component, computed, inject, input, output } from '@angular/core';
import { LanguageService } from '../../../core/language.service';
import { ClassSession } from '../../../core/school.model';
import { Recap } from '../../../core/models/recap.model';
import { NotifyService } from '../../../core/notify.service';
import { RecapsApiService } from '../../../core/recaps-api.service';
import { SessionService } from '../../../core/session.service';
import { confirmRemoval } from '../../confirm-dialog/confirm-dialog.component';
import { formatDate } from '../../dates.utils';
import { REMOVED } from '../../../shared/dialog-action.utils';
import { DialogService } from '../../dialog.service';
import { openForm } from '../../form-dialog/form-dialog.component';
import { letterCount } from '../../forms/letters.utils';
import { UI } from '../../ui.imports';
import { MAX_NOTE } from '../recap.utils';
import { openRecap } from '../recap-dialog/recap-dialog.component';
import { RecapPlayerComponent } from '../recap-player/recap-player.component';
import { actionRunner } from '../../action-runner.utils';
import { dateTitle } from '../../labels.utils';

/**
 * The recap on the page of a class date, for teachers and managers: buttons
 * to write its notes once it has started and to add a video once it has
 * ended, then what there is, with who added it, until when the video stays,
 * and the buttons to change each. Draws nothing for dates that have none and
 * can't get one.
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
  /** A video can be added or replaced. */
  readonly canAdd = input(false);
  /** Notes can be written, also in a school without videos. */
  readonly canNote = input(false);
  /** Something changed: load the date again. */
  readonly changed = output<void>();

  private readonly action = actionRunner(() => this.changed.emit());
  protected readonly busy = this.action.busy;
  /** It has a video, though its file may be gone. */
  protected readonly hasVideo = computed(
    () => !!this.recap()?.video_url || !!this.recap()?.file_missing,
  );
  protected readonly lastDay = computed(() => {
    const day = this.recap()?.last_day;
    return day ? formatDate(day, this.language.current(), { day: 'numeric', month: 'long' }) : '';
  });

  protected async add(): Promise<void> {
    const s = this.session();
    const added = await openRecap(this.dialogs, {
      sessionId: s.id,
      label: dateTitle(s, this.language.current()),
      replacing: this.hasVideo(),
      hasNotes: !!this.recap()?.note,
    });
    if (!added) return;
    this.notify.success('recaps.published');
    this.changed.emit();
  }

  /** Writes the notes, or deletes them from the same dialog. */
  protected async write(): Promise<void> {
    const s = this.session();
    const was = this.recap()?.note ?? null;
    // Two people's, joined when a video arrived, can be longer than one's.
    const maxLength = Math.max(MAX_NOTE, letterCount(was));
    const save = (note: string | null) => this.api.setNote(s.id, note, was);
    const saved = await openForm<{ note: string }, unknown>(this.dialogs, {
      title: was ? 'recaps.editNotes' : 'recaps.addNotes',
      intro: dateTitle(s, this.language.current()),
      fields: [{ key: 'note', label: 'recaps.notes', type: 'textarea', rows: 8, maxLength }],
      value: { note: was ?? '' },
      save: (v) => save(v.note.trim() || null),
      removeLabel: 'recaps.deleteNotes',
      remove: was
        ? async () => {
            const sure = await confirmRemoval(this.dialogs, {
              title: 'recaps.deleteNotesTitle',
              message: 'recaps.deleteNotesHelp',
            });
            if (sure) await save(null);
            return sure;
          }
        : undefined,
    });
    if (saved) this.notify.success(saved === REMOVED ? 'common.deleted' : 'common.saved');
    // Closed without saving too: refused because someone else had written, maybe, and the next try starts from theirs.
    this.changed.emit();
  }

  protected async removeVideo(r: Recap): Promise<void> {
    const ok = await confirmRemoval(this.dialogs, {
      title: 'recaps.deleteTitle',
      message: 'recaps.deleteHelp',
    });
    if (!ok) return;
    await this.action.run(() => this.api.remove(r.id), 'common.deleted');
  }
}
