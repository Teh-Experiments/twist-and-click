import { Component, computed, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { HolidaysApiService } from '../../../../core/holidays-api.service';
import { LanguageService } from '../../../../core/language.service';
import { NotifyService } from '../../../../core/notify.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { Holiday } from '../../../../core/school.model';
import { SetupApiService } from '../../../../core/setup-api.service';
import { formatDate } from '../../../../shared/dates.utils';
import { DialogService } from '../../../../shared/dialog.service';
import { FORM_REMOVE, openForm } from '../../../../shared/form-dialog/form-dialog.component';
import { countKey } from '../../../../shared/labels.utils';
import { loader } from '../../../../shared/loader.utils';
import { RecordListComponent } from '../../../../shared/record-list/record-list.component';
import { UI } from '../../../../shared/ui.imports';
import { openHoliday } from '../holiday-dialog/holiday-dialog.component';
import { untoldVisitors } from '../holiday-dialog/untold-visitors.utils';
import { dateStatus, formatSpan, sortByStatus, spanDays, termOf } from '../setup-records.utils';

/** The holidays, with the term each is in and the classes it calls off. Past ones fold away. */
@Component({
  selector: 'app-holidays-tab',
  imports: [UI, RecordListComponent],
  templateUrl: './holidays-tab.component.html',
  styleUrl: './holidays-tab.component.scss',
})
export class HolidaysTabComponent {
  private readonly api = inject(HolidaysApiService);
  private readonly setupApi = inject(SetupApiService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly today = inject(SchoolClockService).today;

  protected readonly loaded = loader(async () => {
    const [holidays, terms] = await Promise.all([this.api.list(), this.setupApi.terms()]);
    return { holidays, terms };
  });
  private readonly sorted = computed(() =>
    sortByStatus(this.loaded.value()?.holidays ?? [], this.today()),
  );
  protected readonly current = computed(() => this.sorted().filter((h) => !this.isPast(h)));
  protected readonly past = computed(() => this.sorted().filter((h) => this.isPast(h)));

  protected readonly isPast = (h: Holiday) => dateStatus(h, this.today()) === 'past';
  protected readonly span = (h: Holiday) => formatSpan(h, this.language.current());
  protected readonly termOf = (h: Holiday) => termOf(h, this.loaded.value()?.terms ?? []);
  protected readonly days = spanDays;
  protected readonly count = countKey;

  /** Short weekday and day number for a holiday's date tile. */
  protected tile(iso: string): { weekday: string; day: string } {
    const lang = this.language.current();
    return {
      weekday: formatDate(iso, lang, { weekday: 'short' }).replace('.', ''),
      day: formatDate(iso, lang, { day: 'numeric' }),
    };
  }

  async add(): Promise<void> {
    if (await openHoliday(this.dialogs)) await this.loaded.reload();
  }

  async edit(holiday: Holiday): Promise<void> {
    const saved = await openHoliday(this.dialogs, holiday);
    if (saved === FORM_REMOVE) await this.remove(holiday);
    else if (saved) await this.loaded.reload();
  }

  /**
   * Asks first. When it puts classes back on, it offers to email their students
   * and teachers, who may have been told there was no class, and names the
   * visitors, whom the app can't write to.
   */
  private async remove(holiday: Holiday): Promise<void> {
    // Deleting works without knowing what comes back.
    const back = await this.api.removal(holiday.id).catch(() => null);
    const tell = !!back?.mail_configured && back.restored.length > 0;
    const who = untoldVisitors(back, this.language.current());
    const result = await openForm(this.dialogs, {
      title: 'setup.holiday.deleteConfirm',
      intro: who ? this.translate.instant('visitors.untoldDates', { who }) : undefined,
      fields: tell
        ? [{ key: 'notify', label: 'setup.holiday.notifyRestored', type: 'checkbox' }]
        : [],
      value: { notify: true },
      submitLabel: 'common.delete',
      danger: true,
      save: (v: { notify?: boolean }) => this.api.remove(holiday.id, !!v.notify),
    });
    if (!result) return;
    const n = result.emails;
    if (n === null) this.notify.success('common.deleted');
    else this.notify.success(countKey('setup.holiday.deletedTold', n), { n });
    await this.loaded.reload();
  }
}
