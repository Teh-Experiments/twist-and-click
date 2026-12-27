import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../../core/language.service';
import { IncomeStats, TopStudent } from '../../../../../core/school.model';
import { SessionService } from '../../../../../core/session.service';
import { StatsApiService } from '../../../../../core/stats-api.service';
import { GiveBadgeService } from '../../../../../shared/achievements/give-badge.service';
import { driftText } from '../../../../../shared/drift-reason.utils';
import { FORM } from '../../../../../shared/form.imports';
import { countKey } from '../../../../../shared/labels.utils';
import { loader } from '../../../../../shared/loader.utils';
import { StatsTableComponent } from '../../../../../shared/stats-table/stats-table.component';
import {
  StatsAction,
  StatsColumn,
  StatsSort,
} from '../../../../../shared/stats-table/stats-table.model';
import { UI } from '../../../../../shared/ui.imports';
import { studentLink } from '../../stats.service';
import { IncomeService } from '../income.service';

/** The whole year, in the list of periods. */
const YEAR = 0;

/**
 * Statistics > Income: the ten students who should pay the most in the year
 * shown, or in one of its terms (?top=), so the school can look after them:
 * how often they come, whether they may be about to leave, and a button to
 * give them one of the school's badges (while it has achievements on).
 */
@Component({
  selector: 'app-top-students',
  imports: [UI, FORM, StatsTableComponent],
  host: { class: 'block' },
  templateUrl: './top-students.component.html',
  styleUrl: './top-students.component.scss',
})
export class TopStudentsComponent {
  private readonly api = inject(StatsApiService);
  private readonly income = inject(IncomeService);
  private readonly badge = inject(GiveBadgeService);
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  protected readonly countKey = countKey;

  readonly year = input.required<number>();
  /** The terms of that year. */
  readonly terms = input.required<IncomeStats['terms']>();
  /** The term picked, from the address; the whole year when empty. */
  readonly term = input<string>();

  protected readonly termId = computed(
    () => this.terms().find((t) => t.term.id === Number(this.term()))?.term.id ?? YEAR,
  );
  protected readonly loaded = loader(
    () => (this.termId() ? `term-${this.termId()}` : `year-${this.year()}`),
    () => this.api.topStudents(this.termId() ? { term_id: this.termId() } : { year: this.year() }),
    { keep: true },
  );
  protected readonly periods = computed(() => {
    this.language.current();
    return [
      {
        value: YEAR,
        label: this.translate.instant('income.top.allYear', { year: this.year() }) as string,
      },
      ...this.terms().map((t) => ({ value: t.term.id, label: t.term.name })),
    ];
  });

  protected readonly columns = computed<StatsColumn<TopStudent>[]>(() => {
    this.language.current();
    const list = this.loaded.value();
    return [
      {
        key: 'name',
        label: 'stats.student',
        type: 'name',
        value: (s) => s.name,
        link: (s) => studentLink(s.user_id, this.termId() || undefined),
        note: (s) =>
          !s.active
            ? { key: 'income.top.left', tone: 'muted' }
            : s.drifting
              ? { key: 'income.top.drifting', tone: 'warning' }
              : null,
        detail: (s) => {
          if (!s.active || !s.drifting) return null;
          const { key, params } = driftText(s.drifting);
          return this.translate.instant(key, params) as string;
        },
      },
      { key: 'attendance', label: 'stats.attendance', type: 'percent', value: (s) => s.attendance },
      {
        key: 'enrolments',
        label: 'income.enrolments',
        type: 'count',
        value: (s) => s.enrolments,
      },
      ...this.income.moneyColumns<TopStudent>(
        list?.currency ?? 'EUR',
        true,
        !!list?.data.some((s) => s.projected > 0),
      ),
    ];
  });
  protected readonly mostFirst: StatsSort = { key: 'total', dir: 'desc' };
  protected readonly key = (s: TopStudent) => s.user_id;
  protected readonly action = computed<StatsAction<TopStudent> | null>(() =>
    this.session.school()?.achievements
      ? {
          label: 'badges.manage.give',
          icon: 'iconoirStar',
          about: (s) => s.name,
          // While another period loads, the rows are about to change places.
          disabled: (s) => !s.active || this.loaded.loading(),
        }
      : null,
  );

  protected pick(term: number | null): void {
    this.router.navigate([], {
      queryParams: { top: term || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected give(s: TopStudent): void {
    void this.badge.give(s.user_id, s.name);
  }
}
