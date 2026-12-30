import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import {
  ClassStats,
  ClassSummary,
  DanceRole,
  StudentAttendance,
  TermStats,
} from '../../../core/school.model';
import { formatDate } from '../../../shared/dates.utils';
import { StatsColumn, StatsLink } from '../../../shared/stats-table/stats-table.model';
import { LinePoint } from '../../../shared/ui/line-chart/line-chart.component';
import { classLabel, countKey } from '../../../shared/labels.utils';

type EnrolmentRow = TermStats['enrolments']['rows'][number];
/** Attendance of one week, of the school or of one student. */
interface WeekFigures {
  week: string;
  sessions: number;
  absences: number;
  attendance: number | null;
  spots: number;
}

/** Where a student's name leads: their statistics tab, for that term or all terms. None once their data was deleted. */
export function studentLink(
  student: { user_id: number; deleted?: boolean },
  termId?: number,
): StatsLink | null {
  if (student.deleted) return null;
  return {
    path: ['/manager/students', student.user_id],
    query: { tab: 'stats', term: termId ?? 'all' },
  };
}

/** Where a class leads: its statistics for that term, or the current one. */
export function classLink(classId: number, termId?: number): StatsLink {
  return {
    path: ['/manager/stats/classes', classId],
    query: termId ? { term: termId } : undefined,
  };
}

/**
 * The statistics page's tables, and the number formats every statistics page
 * uses. One class's tables are in ClassStatsService, one student's in
 * StudentStatsService, the money in IncomeService and the downloads in
 * StatsExportService.
 */
@Injectable({ providedIn: 'root' })
export class StatsService {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);

  /**
   * Attendance week by week, of the school or of one student, as chart points,
   * with the open spots taken each week as bars.
   */
  weekPoints(stats: { weeks: WeekFigures[] } | null): LinePoint[] {
    const lang = this.language.current();
    return (stats?.weeks ?? []).map((w) => ({
      label: formatDate(w.week, lang, { day: 'numeric', month: 'short' }),
      value: w.attendance,
      bar: w.spots,
      detail: [
        this.translate.instant(countKey('stats.weekClasses', w.sessions), { n: w.sessions }),
        this.translate.instant(countKey('stats.weekAbsences', w.absences), { n: w.absences }),
        ...(w.spots
          ? [this.translate.instant(countKey('stats.weekSpots', w.spots), { n: w.spots })]
          : []),
      ].join(' · '),
    }));
  }

  // The columns of each statistics table. Order: name, attendance, counts: on a laptop the last ones are off the screen.

  /** Attendance by class: lowest first. */
  classColumns(termId: number): StatsColumn<ClassStats>[] {
    return [
      {
        key: 'class',
        label: 'stats.class',
        type: 'name',
        value: (c) => this.classLabel(c.class),
        link: (c) => classLink(c.class.id, termId),
        // Under the name: the table is wider than a laptop's screen as it is.
        detail: (c) => `${this.t('stats.enrolled')}: ${c.enrolled}`,
      },
      { key: 'attendance', label: 'stats.attendance', type: 'percent', value: (c) => c.attendance },
      { key: 'sessions', label: 'stats.sessions', type: 'count', value: (c) => c.sessions },
      { key: 'absences', label: 'stats.absences', type: 'count', value: (c) => c.absences },
      { key: 'late', label: 'stats.late', type: 'count', value: (c) => c.late },
      {
        key: 'balance',
        label: 'stats.balanceAvg',
        type: 'count',
        value: (c) => (c.balance ? c.balance.avg_leaders - c.balance.avg_followers : null),
        text: (c) =>
          c.balance
            ? `${this.num(c.balance.avg_leaders)} / ${this.num(c.balance.avg_followers)}`
            : '—',
      },
      {
        key: 'unbalanced',
        label: 'stats.unbalancedDates',
        type: 'wide',
        value: (c) => c.balance?.unbalanced_sessions ?? null,
      },
      {
        key: 'claimed',
        label: 'stats.covered',
        type: 'count',
        value: (c) => (c.balance ? c.claimed : null),
      },
    ];
  }

  /** Student attendance: absences, open spots taken and the share they came. */
  studentColumns(termId: number): StatsColumn<StudentAttendance>[] {
    return [
      {
        key: 'name',
        label: 'stats.student',
        type: 'name',
        value: (s) => s.name,
        link: (s) => studentLink(s, termId),
      },
      { key: 'attendance', label: 'stats.attendance', type: 'percent', value: (s) => s.attendance },
      { key: 'sessions', label: 'stats.sessions', type: 'count', value: (s) => s.sessions },
      { key: 'absences', label: 'stats.absences', type: 'count', value: (s) => s.absences },
      { key: 'in_time', label: 'stats.inTime', type: 'count', value: (s) => s.in_time },
      { key: 'late', label: 'stats.late', type: 'count', value: (s) => s.late },
      {
        key: 'spots_taken',
        label: 'stats.spotsTaken',
        type: 'count',
        value: (s) => s.spots_taken,
      },
    ];
  }

  /** Enrolments per class, one column per term. */
  enrolmentColumns(st: TermStats): StatsColumn<EnrolmentRow>[] {
    return [
      {
        key: 'class',
        label: 'stats.class',
        type: 'name',
        value: (r) => this.classLabel(r.class),
        link: (r) => classLink(r.class.id, st.term.id),
      },
      ...st.enrolments.terms.map((t): StatsColumn<EnrolmentRow> => ({
        key: 'term-' + t.id,
        label: t.name,
        type: 'count',
        value: (r) => r.counts[t.id] ?? 0,
        main: t.id === st.term.id,
      })),
      ...this.enrolledRoles(st).map((role): StatsColumn<EnrolmentRow> => ({
        key: 'role-' + role,
        label: 'stats.enrolledRole.' + role,
        type: 'count',
        value: (r) => r.roles?.[role] ?? null,
      })),
    ];
  }

  /** The roles to count in this term: leaders and followers, and both when someone dances both. */
  enrolledRoles(st: TermStats): DanceRole[] {
    const rows = st.enrolments.rows.filter((r) => r.roles);
    if (!rows.length) {
      return [];
    }
    return rows.some((r) => r.roles!.both)
      ? ['leader', 'follower', 'both']
      : ['leader', 'follower'];
  }

  pct(v: number | null): string {
    return v === null
      ? '—'
      : new Intl.NumberFormat(this.language.current(), {
          style: 'percent',
          maximumFractionDigits: 0,
        }).format(v);
  }

  /** A whole number (halves round up), so averages like 0.5 leaders read as 1. */
  num(v: number): string {
    return new Intl.NumberFormat(this.language.current(), { maximumFractionDigits: 0 }).format(v);
  }

  /** "Tue 19:00 · Lindy Hop Beginners". */
  classLabel(c: ClassSummary): string {
    return classLabel(c, this.language.current());
  }

  private t(key: string): string {
    return this.translate.instant(key);
  }
}
