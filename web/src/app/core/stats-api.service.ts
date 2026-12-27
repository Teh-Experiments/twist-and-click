import { Injectable, inject } from '@angular/core';
import { ManagerHttpService } from './manager-http.service';
import {
  TermStats,
  IncomeStats,
  TopStudents,
  ClassStatsDetail,
  StudentStats,
  DashboardAttention,
  DashboardSetup,
  DashboardSession,
} from './school.model';

/** The figures managers see: Today, and Statistics by term, class, student and month. */
@Injectable({ providedIn: 'root' })
export class StatsApiService {
  private readonly http = inject(ManagerHttpService);

  dashboard = (days = 7) =>
    this.http.get<{
      data: DashboardSession[];
      today: string;
      timezone: string;
      notice_hours: number;
      attention: DashboardAttention;
      setup?: DashboardSetup;
    }>('dashboard', {
      days: String(days),
    });
  stats = (termId?: number) =>
    this.http.get<TermStats>('stats', termId ? { term_id: String(termId) } : undefined);
  classStats = (classId: number, termId?: number) =>
    this.http.get<ClassStatsDetail>(
      `stats/classes/${classId}`,
      termId ? { term_id: String(termId) } : undefined,
    );
  /** One student's statistics for a term, the current one, or every term ('all'). */
  studentStats = (studentId: number, term?: number | 'all') =>
    this.http.get<StudentStats>(
      `stats/students/${studentId}`,
      term ? { term: String(term) } : undefined,
    );
  /** Expected income month by month in a year (this year by default). */
  income = (year?: number) =>
    this.http.get<IncomeStats>('stats/income', year ? { year: String(year) } : undefined);
  /** The students who bring in the most in a year, or in a whole term. */
  topStudents = (of: { year: number } | { term_id: number }) =>
    this.http.get<TopStudents>(
      'stats/top-students',
      Object.fromEntries(Object.entries(of).map(([key, value]) => [key, String(value)])),
    );
}
