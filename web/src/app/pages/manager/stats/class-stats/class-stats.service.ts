import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import {
  ClassSessionStats,
  ClassStatsDetail,
  ClassStudentStats,
} from '../../../../core/school.model';
import { formatDate } from '../../../../shared/dates.utils';
import { StatsColumn } from '../../../../shared/stats-table/stats-table.model';
import { studentLink } from '../stats.service';

type Coverer = ClassStatsDetail['coverers'][number];

/** The columns of the three tables in one class's statistics. */
@Injectable({ providedIn: 'root' })
export class ClassStatsService {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  /** One class, date by date. */
  sessionColumns(d: ClassStatsDetail): StatsColumn<ClassSessionStats>[] {
    const lang = this.language.current();
    return [
      {
        key: 'date',
        label: 'stats.date',
        type: 'name',
        value: (s) => s.date,
        text: (s) => formatDate(s.date, lang, { weekday: 'short', day: 'numeric', month: 'short' }),
        link: (s) => ({ path: ['/manager/sessions', s.id] }),
      },
      {
        key: 'coming',
        label: 'stats.coming',
        type: 'count',
        // Of the class itself, as its percentage counts them; who took an open spot and the visitors have a column too.
        value: (s) => s.coming - s.spots_taken - s.visitors,
        muted: (s) => `/ ${s.expected}`,
        main: true,
      },
      { key: 'absences', label: 'stats.absences', type: 'count', value: (s) => s.absences },
      { key: 'late', label: 'stats.late', type: 'count', value: (s) => s.late },
      ...(d.partnered
        ? [
            {
              key: 'balance',
              label: 'stats.balanceShort',
              type: 'wide',
              value: (s) => (s.leaders ?? 0) - (s.followers ?? 0),
              text: (s) => `${s.leaders} / ${s.followers}` + (s.both ? ` +${s.both}` : ''),
              note: (s) =>
                s.missing
                  ? {
                      key: 'stats.missing.' + s.missing.role,
                      params: { n: s.missing.count },
                      tone: 'warning',
                    }
                  : null,
            } satisfies StatsColumn<ClassSessionStats>,
            {
              key: 'spots',
              label: 'stats.spotsTaken',
              type: 'count',
              value: (s) => s.spots_taken,
              muted: (s) => `/ ${s.spots_offered}`,
            } satisfies StatsColumn<ClassSessionStats>,
          ]
        : []),
      // Few classes have any.
      ...(d.sessions.some((s) => s.visitors)
        ? [
            {
              key: 'visitors',
              label: 'stats.visitors',
              type: 'count',
              value: (s) => s.visitors,
            } satisfies StatsColumn<ClassSessionStats>,
          ]
        : []),
    ];
  }

  /** The students of one class, with their own attendance. */
  studentColumns(d: ClassStatsDetail): StatsColumn<ClassStudentStats>[] {
    const lang = this.language.current();
    const day = (iso: string) => formatDate(iso, lang, { day: 'numeric', month: 'short' });
    return [
      {
        key: 'name',
        label: 'stats.student',
        type: 'name',
        value: (s) => s.name,
        link: (s) => studentLink(s, d.term.id),
        note: (s) => (s.active ? null : { key: 'setup.accountInactive', tone: 'muted' }),
        detail: (s) =>
          [
            s.joined_on ? this.translate.instant('stats.joinedOn', { date: day(s.joined_on) }) : '',
            s.left_on ? this.translate.instant('stats.leftOn', { date: day(s.left_on) }) : '',
          ]
            .filter(Boolean)
            .join(' · ') || null,
      },
      { key: 'attendance', label: 'stats.attendance', type: 'percent', value: (s) => s.attendance },
      ...(d.partnered
        ? [
            {
              key: 'role',
              label: 'stats.role',
              type: 'text',
              value: (s) => (s.role ? this.t('roles.' + s.role) : null),
            } satisfies StatsColumn<ClassStudentStats>,
          ]
        : []),
      { key: 'sessions', label: 'stats.sessions', type: 'count', value: (s) => s.sessions },
      { key: 'absences', label: 'stats.absences', type: 'count', value: (s) => s.absences },
      { key: 'late', label: 'stats.late', type: 'count', value: (s) => s.late },
    ];
  }

  /** Students from other classes who covered open spots in one class. */
  covererColumns(d: ClassStatsDetail): StatsColumn<Coverer>[] {
    return [
      {
        key: 'name',
        label: 'stats.student',
        type: 'name',
        value: (c) => c.name,
        link: (c) => studentLink(c, d.term.id),
      },
      { key: 'taken', label: 'stats.spotsTaken', type: 'count', value: (c) => c.taken, main: true },
      { key: 'leader', label: 'stats.asLeader', type: 'count', value: (c) => c.leader },
      { key: 'follower', label: 'stats.asFollower', type: 'count', value: (c) => c.follower },
    ];
  }

  private t(key: string): string {
    return this.translate.instant(key);
  }
}
