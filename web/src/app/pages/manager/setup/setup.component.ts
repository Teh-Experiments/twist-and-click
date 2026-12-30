import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { LanguageService } from '../../../core/language.service';
import { HolidaysApiService } from '../../../core/holidays-api.service';
import { SetupApiService } from '../../../core/setup-api.service';
import { Holiday, RoomUsage, Term } from '../../../core/school.model';
import { disciplineTint } from '../../../shared/discipline-colour.utils';
import { actionRunner } from '../../../shared/action-runner.utils';
import { daysBetween, formatDate } from '../../../shared/dates.utils';
import {
  RecordListComponent,
  RecordListConfig,
} from '../../../shared/record-list/record-list.component';
import { MeterComponent } from '../../../shared/ui/meter/meter.component';
import { countKey, weeklyStart } from '../../../shared/labels.utils';
import { UI } from '../../../shared/ui.imports';
import { TermSavingService } from './term-saving.service';
import { DisciplinesTabComponent } from './disciplines-tab/disciplines-tab.component';
import { TeachersTabComponent } from './teachers-tab/teachers-tab.component';
import { BadgesTabComponent } from './badges-tab/badges-tab.component';
import { ChallengesTabComponent } from './challenges-tab/challenges-tab.component';
import { openHoliday } from './holiday-dialog/holiday-dialog.component';
import { HolidayRemovalService } from './holiday-dialog/holiday-removal.service';
import { openTermPrices } from './term-prices/term-prices.component';
import { DialogService } from '../../../shared/dialog.service';
import { SessionService } from '../../../core/session.service';
import { formatMoney, priceOptions } from '../../../shared/money.utils';
import {
  DateStatus,
  dateStatus,
  formatSpan,
  hoursLabel,
  sortByStatus,
  spanDays,
  termGaps,
  termOf,
  termProgress,
  termWeeks,
} from './setup-records.utils';
import { openTerm } from './term-dialog/term-dialog.component';
import { SchoolClockService } from '../../../core/school-clock.service';

const TABS = [
  'disciplines',
  'rooms',
  'terms',
  'holidays',
  'teachers',
  'badges',
  'challenges',
] as const;
type SetupTab = (typeof TABS)[number];

const STATUS_TONE: Record<DateStatus, 'success' | 'accent' | 'muted'> = {
  current: 'success',
  upcoming: 'accent',
  past: 'muted',
};

/**
 * School setup: disciplines and levels, rooms, terms, holidays and teachers, the tab kept
 * in ?tab=. Rooms are cards with how they are used; terms show where they stand
 * (running, next, past) with the gaps no term covers; holidays come up next
 * first. Past terms and holidays fold away. Only the open tab is drawn, so each
 * reloads its figures when opened.
 */
@Component({
  selector: 'app-setup-page',
  imports: [
    HlmTabsImports,
    UI,
    RouterLink,
    MeterComponent,
    DisciplinesTabComponent,
    TeachersTabComponent,
    BadgesTabComponent,
    ChallengesTabComponent,
    RecordListComponent,
  ],
  templateUrl: './setup.component.html',
  styleUrl: './setup.component.scss',
})
export class SetupComponent {
  private readonly api = inject(SetupApiService);
  private readonly holidaysApi = inject(HolidaysApiService);
  private readonly holidayRemoval = inject(HolidayRemovalService);
  private readonly termSaving = inject(TermSavingService);
  private readonly language = inject(LanguageService);
  private readonly router = inject(Router);
  private readonly dialogs = inject(DialogService);
  /** One dialog at a time: the second click of a double click comes before the first dialog has opened. */
  private readonly opening = actionRunner();
  private readonly session = inject(SessionService);

  /** From the ?tab= query parameter. */
  readonly tab = input<string>();
  protected readonly tabs = TABS;
  protected readonly current = computed<SetupTab>(() =>
    TABS.includes(this.tab() as SetupTab) ? (this.tab() as SetupTab) : 'disciplines',
  );

  protected select(tab: string): void {
    if (tab === this.current()) return;
    this.router.navigate([], { queryParams: { tab }, replaceUrl: true });
  }

  protected readonly today = inject(SchoolClockService).today;
  /** The terms as last loaded, for the gaps and for which term a holiday is in. */
  protected readonly termList = signal<Term[]>([]);
  protected readonly gaps = computed(() => termGaps(this.termList(), this.today()));

  protected readonly span = (r: { starts_on: string; ends_on: string }) =>
    formatSpan(r, this.language.current());
  protected readonly status = (r: { starts_on: string; ends_on: string }) =>
    dateStatus(r, this.today());
  protected readonly tone = (r: { starts_on: string; ends_on: string }) =>
    STATUS_TONE[this.status(r)];
  protected readonly progress = (t: Term) => termProgress(t, this.today());
  protected readonly weeks = termWeeks;
  protected readonly days = spanDays;
  protected readonly hours = hoursLabel;
  protected readonly tint = disciplineTint;
  protected readonly termOf = (h: Holiday) => termOf(h, this.termList());
  protected readonly count = countKey;
  protected readonly daysUntil = (iso: string) => daysBetween(this.today(), iso);
  /** Short weekday and day number for a holiday's date tile. */
  protected tile(iso: string): { weekday: string; day: string } {
    const lang = this.language.current();
    return {
      weekday: formatDate(iso, lang, { weekday: 'short' }).replace('.', ''),
      day: formatDate(iso, lang, { day: 'numeric' }),
    };
  }
  protected money(v: number): string {
    return formatMoney(v, this.session.school()?.currency ?? 'EUR', this.language.current());
  }

  protected readonly options = priceOptions;

  /** How many bundles a term offers (it lists one row per bundle and option). */
  protected bundleCount(t: Term): number {
    return new Set((t.bundles ?? []).map((b) => b.classes)).size;
  }

  /** Opens a term's prices; the cards reload after a save. */
  protected async prices(t: Term, list: RecordListComponent<Term>): Promise<void> {
    await this.opening.run(async () => {
      if (await openTermPrices(this.dialogs, this.api, t)) await list.records.reload();
    });
  }

  protected classLabel(c: { weekday: number; starts_at: string }): string {
    return weeklyStart(c, this.language.current());
  }

  protected readonly rooms: RecordListConfig<RoomUsage> = {
    help: 'setup.room.help',
    empty: 'setup.room.empty',
    addTitle: 'setup.room.add',
    editTitle: 'setup.room.edit',
    deleteConfirm: 'setup.room.deleteConfirm',
    name: (record) => record.name,
    fields: [
      { key: 'name', label: 'setup.name', type: 'text', required: true },
      { key: 'capacity', label: 'setup.room.capacity', type: 'number' },
      { key: 'active', label: 'setup.active', type: 'checkbox' },
    ],
    defaults: { active: true },
    load: () => this.api.roomUsage(),
    create: (v) => this.api.createRoom(v),
    update: (id, v) => this.api.updateRoom(id, v),
    remove: (id) => this.api.deleteRoom(id),
  };

  protected readonly terms: RecordListConfig<Term> = {
    help: 'setup.term.help',
    empty: 'setup.term.empty',
    addTitle: 'setup.term.add',
    editTitle: 'setup.term.edit',
    deleteConfirm: 'setup.term.deleteConfirm',
    name: (record) => record.name,
    fields: [],
    form: (t, save) => openTerm(this.dialogs, { term: t, value: this.newTerm(), save }),
    load: () => this.loadTerms(),
    sort: (rows) => sortByStatus(rows, this.today()),
    folded: (t) => this.status(t) === 'past',
    foldedLabel: 'setup.term.past',
    create: (v) => this.api.createTerm(v),
    update: (id, v) => this.termSaving.update(id, v),
    remove: (id) => this.termSaving.remove(id),
  };

  protected readonly holidays: RecordListConfig<Holiday> = {
    help: 'setup.holiday.help',
    empty: 'setup.holiday.empty',
    addTitle: 'setup.holiday.add',
    editTitle: 'setup.holiday.edit',
    name: (record) => record.name,
    fields: [],
    form: (holiday, save) => openHoliday(this.dialogs, { holiday, save }),
    load: async () => {
      const [holidays] = await Promise.all([this.holidaysApi.list(), this.loadTerms()]);
      return holidays;
    },
    sort: (rows) => sortByStatus(rows, this.today()),
    folded: (h) => this.status(h) === 'past',
    foldedLabel: 'setup.holiday.past',
    create: (v) => this.holidaysApi.create(v),
    update: (id, v) => this.holidaysApi.update(id, v),
    removeForm: (h) => this.holidayRemoval.remove(h),
  };

  /** A new term is as long as the latest one (and copies its prices); quarterly at first. */
  private newTerm(): Partial<Term> {
    const latest = [...this.termList()].sort((a, b) => b.starts_on.localeCompare(a.starts_on))[0];
    return { period: latest?.period ?? 'quarterly' };
  }

  private async loadTerms(): Promise<Term[]> {
    const terms = await this.api.terms();
    this.termList.set(terms);
    return terms;
  }
}
