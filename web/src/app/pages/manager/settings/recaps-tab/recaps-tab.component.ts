import { Component, computed, inject, input, output } from '@angular/core';
import { form } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/language.service';
import { Recap } from '../../../../core/models/recap.model';
import { NotifyService } from '../../../../core/notify.service';
import { RecapsApiService } from '../../../../core/recaps-api.service';
import { SettingsApiService } from '../../../../core/settings-api.service';
import { SchoolSettings } from '../../../../core/school.model';
import { SessionService } from '../../../../core/session.service';
import { formatBytes } from '../../../../shared/bytes.utils';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { formatDate } from '../../../../shared/dates.utils';
import { DialogService } from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { sendFormOrNotify } from '../../../../shared/forms/form-errors.utils';
import { SelectOption } from '../../../../shared/forms/select/select.component';
import { MeterComponent } from '../../../../shared/ui/meter/meter.component';
import { UI } from '../../../../shared/ui.imports';
import { changesOf } from '../../../../shared/changes.utils';
import { unsavedForm } from '../unsaved-form.utils';
import { loader } from '../../../../shared/loader.utils';
import { classTitle } from '../../../../shared/labels.utils';

const GB = 1024;
const SPACES = [1, 2, 5, 10, 20, 50, 100].map((n) => n * GB);

const formOf = (s: SchoolSettings) => ({
  recaps_enabled: s.recaps_enabled ?? false,
  // null is a choice: no last day.
  recap_days: s.recap_days === undefined ? 60 : s.recap_days,
  recap_space_mb: s.recap_space_mb ?? 5 * GB,
});

/**
 * Settings > Recaps: the switch, how long videos stay, the space they may
 * take and take now, and every video from the largest down, to delete some
 * when space runs low. Switching videos off hides them; it deletes none, and
 * the notes of the classes need no switch.
 */
@Component({
  selector: 'app-recaps-tab',
  imports: [UI, FORM, RouterLink, MeterComponent],
  templateUrl: './recaps-tab.component.html',
  styleUrl: './recaps-tab.component.scss',
})
export class RecapsTabComponent {
  private readonly api = inject(SettingsApiService);
  private readonly recapsApi = inject(RecapsApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialogs = inject(DialogService);
  private readonly session = inject(SessionService);
  private readonly language = inject(LanguageService);

  readonly settings = input.required<SchoolSettings>();
  readonly saved = output<SchoolSettings>();

  protected readonly days: SelectOption<number | null>[] = [
    ...[30, 60, 90, 180].map((n) => ({
      value: n,
      key: 'settings.recaps.daysOption',
      params: { n },
    })),
    { value: null, key: 'settings.recaps.keep' },
  ];
  /** The usual sizes, and the saved one if it is another. */
  protected readonly spaces = computed<SelectOption<number>[]>(() =>
    [...new Set([...SPACES, formOf(this.settings()).recap_space_mb])]
      .sort((a, b) => a - b)
      .map((mb) => ({ value: mb, label: this.bytes(mb * 1024 * 1024) })),
  );

  protected readonly list = loader(
    () => true,
    () => this.recapsApi.list(),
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

  protected readonly model = unsavedForm(this.settings, formOf);
  protected readonly form = form(this.model, {
    submission: {
      action: (f) =>
        sendFormOrNotify(f, this.notify, async () => {
          const saved = await this.api.saveSettings(
            changesOf(this.model(), formOf(this.settings())),
          );
          f().reset(formOf(saved));
          this.saved.emit(saved);
          await Promise.all([this.session.load(), this.list.reload()]);
          this.notify.success('common.saved');
        }),
    },
  });

  protected bytes(n: number): string {
    return formatBytes(n, this.language.current());
  }

  protected async remove(r: Recap): Promise<void> {
    const ok = await confirm(this.dialogs, {
      title: 'recaps.deleteTitle',
      message: 'recaps.deleteHelp',
    });
    if (!ok) return;
    try {
      await this.recapsApi.remove(r.id);
      this.notify.success('common.deleted');
    } catch (err) {
      this.notify.error(err);
    }
    await this.list.reload();
  }
}
