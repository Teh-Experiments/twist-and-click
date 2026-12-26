import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmSkeleton } from '@spartan-ng/helm/skeleton';
import { NgIcon } from '@ng-icons/core';
import { LanguageService } from '../../../core/language.service';
import { TermWrapUp } from '../../../core/models/engagement.model';
import { NotifyService } from '../../../core/notify.service';
import { StudentApiService } from '../../../core/student-api.service';
import { injectDialogData, injectDialogRef } from '../../../shared/dialog.service';
import { TermCardService } from './term-card.service';
import { CARD_HEIGHT, CARD_WIDTH, drawTermCard, readTheme } from './term-card.utils';

export interface TermCardData {
  /** The term to draw; without it, the one Home offers (or the current one). */
  termId?: number;
}

/**
 * A student's term as a picture in the school's colours, drawn in the
 * browser: classes danced, hours, top style, run of weeks, badges and goal.
 * They can share it (phones offer their apps) or save it.
 */
@Component({
  selector: 'app-term-card-dialog',
  host: { class: 'flex flex-col gap-5' },
  imports: [HlmButton, HlmDialogImports, HlmSkeleton, NgIcon, TranslatePipe],
  templateUrl: './term-card-dialog.component.html',
  styleUrl: './term-card-dialog.component.scss',
})
export class TermCardDialogComponent implements OnInit, OnDestroy {
  private readonly data = injectDialogData<TermCardData>();
  protected readonly ref = injectDialogRef<unknown>();
  private readonly api = inject(StudentApiService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);
  private readonly cards = inject(TermCardService);

  protected readonly wrapUp = signal<TermWrapUp | null>(null);
  /** The picture, as an address the page can show. */
  protected readonly image = signal('');
  protected readonly failed = signal(false);
  private blob: Blob | null = null;

  async ngOnInit(): Promise<void> {
    try {
      const w = await this.api.termSummary(this.data.termId);
      this.wrapUp.set(w);
      await this.draw(w);
    } catch (err) {
      this.failed.set(true);
      this.notify.error(err);
    }
  }

  ngOnDestroy(): void {
    if (this.image()) URL.revokeObjectURL(this.image());
  }

  private async draw(w: TermWrapUp): Promise<void> {
    await document.fonts?.ready;
    const canvas = document.createElement('canvas');
    canvas.width = CARD_WIDTH;
    canvas.height = CARD_HEIGHT;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas');
    drawTermCard(ctx, this.cards.texts(w, this.language.current()), readTheme(document));
    this.blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
    if (!this.blob) throw new Error('No image');
    this.image.set(URL.createObjectURL(this.blob));
  }

  private fileName(): string {
    return `${(this.wrapUp()?.term.name ?? 'term').replace(/[^\p{L}\p{N}]+/gu, '-')}.png`;
  }

  /** Phones offer their apps; elsewhere the picture is saved. */
  protected readonly canShare = () => {
    if (!this.blob || typeof navigator.canShare !== 'function') return false;
    return navigator.canShare({
      files: [new File([this.blob], this.fileName(), { type: 'image/png' })],
    });
  };

  async share(): Promise<void> {
    const file = new File([this.blob!], this.fileName(), { type: 'image/png' });
    try {
      await navigator.share({ files: [file], title: this.wrapUp()?.term.name });
    } catch (err) {
      // Closing the share sheet is not an error.
      if ((err as Error).name !== 'AbortError') this.save();
    }
  }

  save(): void {
    const a = document.createElement('a');
    a.href = this.image();
    a.download = this.fileName();
    a.click();
  }
}
