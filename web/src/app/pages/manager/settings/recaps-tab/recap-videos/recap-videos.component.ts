import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../../core/language.service';
import { Recap } from '../../../../../core/models/recap.model';
import { RecapsApiService } from '../../../../../core/recaps-api.service';
import { actionRunner } from '../../../../../shared/action-runner.utils';
import { formatBytes } from '../../../../../shared/bytes.utils';
import { confirmRemoval } from '../../../../../shared/confirm-dialog/confirm-dialog.component';
import { formatDate } from '../../../../../shared/dates.utils';
import { DialogService } from '../../../../../shared/dialog.service';
import { classTitle } from '../../../../../shared/labels.utils';
import { loader } from '../../../../../shared/loader.utils';
import { MeterComponent } from '../../../../../shared/ui/meter/meter.component';
import { UI } from '../../../../../shared/ui.imports';

/**
 * The space the recap videos take, and every video from the largest down, to
 * delete some when it runs low.
 */
@Component({
  selector: 'app-recap-videos',
  imports: [UI, RouterLink, MeterComponent],
  templateUrl: './recap-videos.component.html',
  styleUrl: './recap-videos.component.scss',
})
export class RecapVideosComponent {
  private readonly recapsApi = inject(RecapsApiService);
  private readonly dialogs = inject(DialogService);
  private readonly language = inject(LanguageService);

  /** The space saved, in MB: once it changes, the list says how much is left. */
  readonly space = input.required<number>();

  protected readonly list = loader(
    () => this.space(),
    () => this.recapsApi.list(),
    { keep: true },
  );
  protected readonly rows = computed(() =>
    [...(this.list.value()?.data ?? [])]
      .sort((a, b) => b.size - a.size)
      .map((r) => ({
        ...r,
        name: classTitle(r.class),
        day: formatDate(r.date, this.language.current(), { day: 'numeric', month: 'short' }),
        weight: this.bytes(r.size),
      })),
  );

  private readonly action = actionRunner(() => this.list.reload());

  protected bytes(n: number): string {
    return formatBytes(n, this.language.current());
  }

  protected async remove(r: Recap): Promise<void> {
    const ok = await confirmRemoval(this.dialogs, {
      title: 'recaps.deleteTitle',
      message: 'recaps.deleteHelp',
    });
    if (!ok) return;
    await this.action.run(() => this.recapsApi.remove(r.id), 'common.deleted');
  }
}
