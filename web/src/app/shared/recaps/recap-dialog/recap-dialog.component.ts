import { Component, OnDestroy, inject, signal } from '@angular/core';
import { form } from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { NotifyService, errorMessage } from '../../../core/notify.service';
import { DialogService, injectDialogData, injectDialogRef } from '../../dialog.service';
import { FORM } from '../../form.imports';
import { focusFirstError } from '../../forms/form-errors.utils';
import { LetterCountComponent } from '../../forms/letter-count/letter-count.component';
import { longText } from '../../forms/long-text.validators';
import { MeterComponent } from '../../ui/meter/meter.component';
import { UI } from '../../ui.imports';
import { RecapPublishService } from '../recap-publish.service';
import { MAX_NOTE } from '../recap.utils';
import { VideoError } from '../recap-video.service';
import { pickedFile } from '../../picked-file.utils';

export interface RecapDialogData {
  sessionId: number;
  /** The class and its date, under the title. */
  label: string;
  /** There is one already, which stays visible until the new one is ready. */
  replacing: boolean;
  /** The date has notes, which go on with the new video: they are edited on its page. */
  hasNotes: boolean;
}

/**
 * Adding a recap: pick a video, see it, write some notes if useful, publish.
 * While it is made smaller and sent the page has to stay open; Cancel stops it.
 */
@Component({
  selector: 'app-recap-dialog',
  host: { class: 'flex flex-col gap-6' },
  imports: [UI, FORM, HlmDialogImports, LetterCountComponent, MeterComponent],
  providers: [RecapPublishService],
  templateUrl: './recap-dialog.component.html',
  styleUrl: './recap-dialog.component.scss',
})
export class RecapDialogComponent implements OnDestroy {
  protected readonly data = injectDialogData<RecapDialogData>();
  private readonly ref = injectDialogRef<boolean>();
  private readonly translate = inject(TranslateService);
  private readonly notify = inject(NotifyService);
  protected readonly publishing = inject(RecapPublishService);

  protected readonly maxNote = MAX_NOTE;
  protected readonly file = signal<File | null>(null);
  /** Address of the chosen file for the preview; null when the browser cannot show it. */
  protected readonly preview = signal<string | null>(null);
  protected readonly error = signal('');

  private readonly model = signal({ note: '' });
  protected readonly form = form(this.model, (p) => longText(p.note, MAX_NOTE));

  /** Going back in the browser closes the dialog too: what was being sent is lost, so it says so. */
  ngOnDestroy(): void {
    if (this.publishing.step() !== 'idle') {
      this.notify.errorText(this.translate.instant('recaps.interrupted'));
    }
    this.publishing.cancel();
    this.show(null);
  }

  protected pick(event: Event): void {
    const file = pickedFile(event);
    if (file) this.show(file);
  }

  protected async publish(): Promise<void> {
    if (!this.form().valid()) return focusFirstError(this.form);
    this.error.set('');
    try {
      const note = this.model().note.trim() || null;
      await this.publishing.publish(this.data.sessionId, this.file()!, note);
      this.ref.close(true);
    } catch (err) {
      this.error.set(this.explain(err));
    }
  }

  protected cancel(): void {
    if (this.publishing.step() === 'idle') this.ref.close(false);
    else this.publishing.cancel();
  }

  private explain(err: unknown): string {
    if (err instanceof VideoError) return this.translate.instant('recaps.problems.' + err.problem);
    // Stopped with Cancel: the video is still there to try again.
    if (err instanceof DOMException && err.name === 'AbortError') return '';
    return errorMessage(err, this.translate);
  }

  private show(file: File | null): void {
    const old = this.preview();
    if (old) URL.revokeObjectURL(old);
    this.error.set('');
    this.file.set(file);
    this.preview.set(file ? URL.createObjectURL(file) : null);
  }
}

/** Opens the dialog; true when a recap was published. */
export function openRecap(dialogs: DialogService, data: RecapDialogData): Promise<boolean> {
  return dialogs.open<boolean>(RecapDialogComponent, data, 'md', true).then((r) => r === true);
}
