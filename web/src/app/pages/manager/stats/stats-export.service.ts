import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import { ClassStatsDetail, StudentStats, TermStats } from '../../../core/school.model';
import { downloadCsv, toCsv } from '../../../shared/csv.utils';
import { StatsService } from './stats.service';

type Row = (string | number | null)[];

/** The statistics tables as spreadsheets (CSV), in the interface language. */
@Injectable({ providedIn: 'root' })
export class StatsExportService {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly stats = inject(StatsService);

  exportClasses(st: TermStats): void {
    this.save(st, 'attendance', [
      [
        this.t('stats.class'),
        this.t('stats.sessions'),
        this.t('stats.absences'),
        this.t('stats.late'),
        this.t('stats.enrolledRole.leader'),
        this.t('stats.enrolledRole.follower'),
        this.t('stats.unbalancedDates'),
        this.t('stats.covered'),
        this.t('stats.attendance') + ' (%)',
      ],
      ...st.classes.map((c) => [
        this.stats.classLabel(c.class),
        c.sessions,
        c.absences,
        c.late,
        c.balance?.avg_leaders ?? null,
        c.balance?.avg_followers ?? null,
        c.balance?.unbalanced_sessions ?? null,
        c.balance ? c.claimed : null,
        pctNumber(c.attendance),
      ]),
    ]);
  }

  exportStudents(st: TermStats): void {
    this.save(st, 'student-attendance', [
      [
        this.t('stats.student'),
        this.t('stats.sessions'),
        this.t('stats.absences'),
        this.t('stats.inTime'),
        this.t('stats.late'),
        this.t('stats.spotsTaken'),
        this.t('stats.attendance') + ' (%)',
      ],
      ...st.students.map((s) => [
        s.name,
        s.sessions,
        s.absences,
        s.in_time,
        s.late,
        s.spots_taken,
        pctNumber(s.attendance),
      ]),
    ]);
  }

  exportEnrolments(st: TermStats): void {
    const roles = this.stats.enrolledRoles(st);
    this.save(st, 'enrolments', [
      [
        this.t('stats.class'),
        ...st.enrolments.terms.map((t) => t.name),
        ...roles.map((role) => `${this.t('stats.enrolledRole.' + role)} (${st.term.name})`),
      ],
      ...st.enrolments.rows.map((r) => [
        this.stats.classLabel(r.class),
        ...st.enrolments.terms.map((t) => r.counts[t.id] ?? 0),
        ...roles.map((role) => r.roles?.[role] ?? null),
      ]),
    ]);
  }

  /** The sessions of one class, for a spreadsheet. */
  exportClassSessions(d: ClassStatsDetail): void {
    this.saveAs(this.fileName('class-sessions', d), [
      [
        this.t('stats.date'),
        this.t('stats.time'),
        this.t('stats.expected'),
        this.t('stats.coming'),
        this.t('stats.absences'),
        this.t('stats.inTime'),
        this.t('stats.late'),
        ...(d.partnered
          ? [
              this.t('stats.enrolledRole.leader'),
              this.t('stats.enrolledRole.follower'),
              this.t('stats.both'),
            ]
          : []),
        this.t('stats.spotsTaken'),
        this.t('stats.spotsOffered'),
        this.t('stats.visitors'),
      ],
      ...d.sessions.map((s) => [
        s.date,
        s.start,
        s.expected,
        // As the table on screen: open spots and visitors have a column each.
        s.coming - s.spots_taken - s.visitors,
        s.absences,
        s.in_time,
        s.late,
        ...(d.partnered ? [s.leaders, s.followers, s.both] : []),
        s.spots_taken,
        s.spots_offered,
        s.visitors,
      ]),
    ]);
  }

  /** The students of one class with their attendance, for a spreadsheet. */
  exportClassStudents(d: ClassStatsDetail): void {
    this.saveAs(this.fileName('class-students', d), [
      [
        this.t('stats.student'),
        this.t('stats.role'),
        this.t('stats.sessions'),
        this.t('stats.absences'),
        this.t('stats.inTime'),
        this.t('stats.late'),
        this.t('stats.attendance') + ' (%)',
        this.t('stats.joined'),
        this.t('stats.left'),
      ],
      ...d.students.map((s) => [
        s.name,
        s.role ? this.t('roles.' + s.role) : '',
        s.sessions,
        s.absences,
        s.in_time,
        s.late,
        pctNumber(s.attendance),
        s.joined_on,
        s.left_on,
      ]),
    ]);
  }

  /** Who came from other classes to cover open spots, for a spreadsheet. */
  exportClassCoverers(d: ClassStatsDetail): void {
    this.saveAs(this.fileName('class-coverers', d), [
      [
        this.t('stats.student'),
        this.t('stats.spotsTaken'),
        this.t('stats.asLeader'),
        this.t('stats.asFollower'),
      ],
      ...d.coverers.map((c) => [c.name, c.taken, c.leader, c.follower]),
    ]);
  }

  /** One student's classes, for a spreadsheet. */
  exportStudentClasses(st: StudentStats): void {
    this.saveAs(this.studentFile('student-classes', st), [
      [
        this.t('stats.class'),
        this.t('stats.role'),
        this.t('stats.sessions'),
        this.t('stats.absences'),
        this.t('stats.inTime'),
        this.t('stats.late'),
        this.t('stats.attendance') + ' (%)',
      ],
      ...st.classes.map((c) => [
        this.stats.classLabel(c.class),
        c.role ? this.t('roles.' + c.role) : '',
        c.sessions,
        c.absences,
        c.in_time,
        c.late,
        pctNumber(c.attendance),
      ]),
    ]);
  }

  /** The open spots one student covered, for a spreadsheet. */
  exportStudentSpots(st: StudentStats): void {
    this.saveAs(this.studentFile('student-spots', st), [
      [this.t('stats.date'), this.t('stats.time'), this.t('stats.class'), this.t('stats.role')],
      ...st.spots.map((s) => [
        s.date,
        s.start,
        this.stats.classLabel(s.class),
        this.t('roles.' + s.role),
      ]),
    ]);
  }

  private studentFile(name: string, st: StudentStats): string {
    const label = `${st.student.name}-${st.term?.name ?? this.t('stats.allTerms')}`;
    return `${name}-${label.replace(/[^\p{L}\p{N}]+/gu, '-')}.csv`;
  }

  private fileName(name: string, d: ClassStatsDetail): string {
    const c = d.class;
    const label = `${c.discipline.name}-${c.level.name}-${c.weekday}-${c.starts_at}-${d.term.name}`;
    return `${name}-${label.replace(/[^\p{L}\p{N}]+/gu, '-')}.csv`;
  }

  private t(key: string): string {
    return this.translate.instant(key);
  }

  private save(st: TermStats, name: string, rows: Row[]): void {
    const term = st.term.name.replace(/[^\p{L}\p{N}]+/gu, '-');
    this.saveAs(`${name}-${term}.csv`, rows);
  }

  private saveAs(file: string, rows: Row[]): void {
    downloadCsv(file, toCsv(rows, this.language.current()));
  }
}

/** Attendance as a percentage with one decimal, for spreadsheets. */
function pctNumber(v: number | null): number | null {
  return v === null ? null : Math.round(v * 1000) / 10;
}
