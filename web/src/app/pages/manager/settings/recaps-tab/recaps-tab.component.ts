import { Component, computed, inject, input, output } from '@angular/core';
import { form } from '@angular/forms/signals';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { SettingsApiService } from '../../../../core/settings-api.service';
import { SchoolSettings } from '../../../../core/school.model';
import { SessionService } from '../../../../core/session.service';
import { formatBytes } from '../../../../shared/bytes.utils';
import { FORM } from '../../../../shared/form.imports';
import { sendFormOrNotify } from '../../../../shared/forms/form-errors.utils';
import { resetToSaved } from '../../../../shared/forms/keep-typed.utils';
import { SelectOption } from '../../../../shared/forms/select/select.component';
import { UI } from '../../../../shared/ui.imports';
import { changesOf } from '../../../../shared/changes.utils';
import { unsavedForm } from '../unsaved-form.utils';
import { RecapVideosComponent } from './recap-videos/recap-videos.component';

const GB = 1024;
const SPACES = [1, 2, 5, 10, 20, 50, 100].map((n) => n * GB);

const formOf = (s: SchoolSettings) => ({
  recaps_enabled: s.recaps_enabled,
  recap_days: s.recap_days,
  recap_space_mb: s.recap_space_mb,
});

/**
 * Settings > Recaps: the switch, how long videos stay and the space they may
 * take, with the videos there are beside it. Switching videos off hides them;
 * it deletes none, and the notes of the classes need no switch.
 */
@Component({
  selector: 'app-recaps-tab',
  imports: [UI, FORM, RecapVideosComponent],
  templateUrl: './recaps-tab.component.html',
  styleUrl: './recaps-tab.component.scss',
})
export class RecapsTabComponent {
  private readonly api = inject(SettingsApiService);
  private readonly notify = inject(NotifyService);
  private readonly session = inject(SessionService);
  private readonly language = inject(LanguageService);

  readonly settings = input.required<SchoolSettings>();
  /** Whether the tab is on screen: the videos are asked for each time it opens. */
  readonly open = input.required<boolean>();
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
      .map((mb) => ({ value: mb, label: formatBytes(mb * 1024 * 1024, this.language.current()) })),
  );

  protected readonly model = unsavedForm(this.settings, formOf);
  protected readonly form = form(this.model, {
    submission: {
      action: (f) =>
        sendFormOrNotify(f, this.notify, async () => {
          const sent = this.model();
          const saved = await this.api.save(changesOf(sent, formOf(this.settings())));
          resetToSaved(f, sent, formOf(saved));
          this.saved.emit(saved);
          await this.session.load();
          this.notify.success('common.saved');
        }),
    },
  });
}
