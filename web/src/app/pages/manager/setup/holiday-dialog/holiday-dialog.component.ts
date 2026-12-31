import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { form, maxLength, required } from '@angular/forms/signals';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HolidaysApiService, SavedHoliday } from '../../../../core/holidays-api.service';
import { LanguageService } from '../../../../core/language.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { NotifyService, errorMessage } from '../../../../core/notify.service';
import { Holiday, HolidayDate } from '../../../../core/school.model';
import { formatDate } from '../../../../shared/dates.utils';
import { REMOVED, dialogAction } from '../../../../shared/dialog-action.utils';
import {
  DialogService,
  holdDialogWhile,
  injectDialogData,
  injectDialogRef,
} from '../../../../shared/dialog.service';
import { FORM } from '../../../../shared/form.imports';
import { sendForm } from '../../../../shared/forms/form-errors.utils';
import { countKey } from '../../../../shared/labels.utils';
import { loader } from '../../../../shared/loader.utils';
import { LoadFailedComponent } from '../../../../shared/ui/load-failed/load-failed.component';
import { untoldVisitors } from './untold-visitors.utils';
import { TellBoxComponent } from '../../../../shared/forms/tell-box/tell-box.component';

interface HolidayDialogData {
  /** The one to edit; none for a new one. */
  holiday?: Holiday;
  /** Asks, and deletes it. */
  remove?: () => Promise<boolean>;
}

/** Class dates listed by name before "and n more". */
const LISTED = 5;

/**
 * A holiday's name and days. As soon as both days are in, it shows which
 * classes would be cancelled, or take place again when a saved one gets
 * shorter, and how many people that touches, offers to
 * email them, and names the visitors, who have to be told in person. Closes
 * with the saved holiday, or REMOVED once it is deleted.
 */
@Component({
  selector: 'app-holiday-dialog',
  // The dialog frame spaces its direct children; this host is its only child.
  host: { class: 'flex flex-col gap-6' },
  imports: [
    FORM,
    LoadFailedComponent,
    HlmButton,
    HlmDialogImports,
    TranslatePipe,
    TellBoxComponent,
  ],
  templateUrl: './holiday-dialog.component.html',
  styleUrl: './holiday-dialog.component.scss',
})
export class HolidayDialogComponent {
  protected readonly data = injectDialogData<HolidayDialogData>();
  protected readonly ref = injectDialogRef<SavedHoliday | typeof REMOVED>();
  protected readonly held = holdDialogWhile(() => this.removing.busy() || this.form().submitting());
  private readonly api = inject(HolidaysApiService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly today = inject(SchoolClockService).today;
  protected readonly countKey = countKey;
  protected readonly error = signal('');
  private readonly removing = dialogAction(this.error);

  private readonly model = signal({
    name: this.data.holiday?.name ?? '',
    starts_on: this.data.holiday?.starts_on ?? '',
    ends_on: this.data.holiday?.ends_on ?? '',
    notify: true,
  });
  protected readonly form = form(
    this.model,
    (p) => {
      required(p.name);
      maxLength(p.name, 80);
      required(p.starts_on);
      required(p.ends_on);
    },
    { submission: { action: (f) => sendForm(f, this.error, this.translate, () => this.save()) } },
  );

  private readonly first = computed(() => this.model().starts_on);

  constructor() {
    // Most holidays last a day: the last one goes with the first until it is picked.
    effect(() => {
      const first = this.first();
      untracked(() => {
        const last = this.model().ends_on;
        const picked = !!this.data.holiday || this.form.ends_on().dirty();
        // A year half typed is one of the first centuries.
        if (first < '2000' || (picked && last >= first)) return;
        this.model.update((m) => ({ ...m, ends_on: first }));
      });
    });
  }

  private readonly days = computed(() => {
    const { starts_on, ends_on } = this.model();
    return starts_on && ends_on && starts_on <= ends_on ? `${starts_on} ${ends_on}` : '';
  });
  /** What saving it now would cancel; null while the days are not in. Saving waits for it, and works if it fails. */
  protected readonly looked = loader(
    () => this.days(),
    async (days) => {
      const [from, to] = days.split(' ');
      return days ? this.api.preview(from, to, this.data.holiday?.id) : null;
    },
  );
  protected readonly preview = computed(() => this.looked.value() ?? null);
  /** Looking: saving now would tell nobody, without having asked. */
  protected readonly looking = computed(() => !!this.days() && this.looked.loading());
  /** Days the server says no to, and why. */
  protected readonly refused = computed(() => {
    const err = this.looked.error();
    return err instanceof HttpErrorResponse && err.status === 422
      ? errorMessage(err, this.translate)
      : '';
  });
  /** What changes: the classes it cancels, and the ones that are back on. */
  protected readonly changes = computed(() => {
    const p = this.preview();
    return [
      { title: 'setup.holiday.cancels', dates: p?.sessions ?? [] },
      { title: 'setup.holiday.restores', dates: p?.restored ?? [] },
    ]
      .filter((c) => c.dates.length)
      .map(({ title, dates }) => ({
        title,
        n: dates.length,
        listed: dates.slice(0, LISTED).map((d) => this.withDay(d)),
        more: dates.length - LISTED,
      }));
  });

  /** Days gone by, today's among them, keep the classes that were held. */
  protected readonly begun = computed(() => this.model().starts_on <= this.today());
  protected readonly allPast = computed(() => this.model().ends_on < this.today());

  protected readonly untold = computed(() =>
    untoldVisitors(this.preview(), this.language.current()),
  );

  private withDay(d: HolidayDate) {
    const day = formatDate(d.date, this.language.current(), {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    return { ...d, day };
  }

  protected remove(action: () => Promise<boolean>): Promise<void> {
    return this.removing.run(action, () => this.ref.close(REMOVED));
  }

  private async save(): Promise<void> {
    const { notify, ...holiday } = this.model();
    const tell = notify && this.changes().length > 0;
    const input = { ...holiday, notify: tell };
    const { id } = this.data.holiday ?? {};
    const saved = await (id ? this.api.update(id, input) : this.api.create(input));
    const n = saved.emails;
    if (n) this.notify.success(countKey('setup.holiday.savedTold', n), { n });
    else this.notify.success('common.saved');
    this.ref.close(saved);
  }
}

/** Opens a holiday, or a new one; resolves with it saved, REMOVED, or undefined if cancelled. */
export function openHoliday(
  dialogs: DialogService,
  data: HolidayDialogData = {},
): Promise<SavedHoliday | typeof REMOVED | undefined> {
  return dialogs.open(HolidayDialogComponent, data);
}
