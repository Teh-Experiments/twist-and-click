import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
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
  private readonly http = inject(ApiHttpService);

  dashboard = (days = 7) =>
    this.http.get<{
      data: DashboardSession[];
      today: string;
      timezone: string;
      notice_hours: number;
      attention: DashboardAttention;
      setup: DashboardSetup;
    }>('manager/dashboard', { days });
  stats = (termId?: number) => this.http.get<TermStats>('manager/stats', { term_id: termId });
  classStats = (classId: number, termId?: number) =>
    this.http.get<ClassStatsDetail>(`manager/stats/classes/${classId}`, { term_id: termId });
  /** One student's statistics for a term, the current one, or every term ('all'). */
  studentStats = (studentId: number, term?: number | 'all') =>
    this.http.get<StudentStats>(`manager/stats/students/${studentId}`, { term });
  /** Expected income month by month in a year (this year by default). */
  income = (year?: number) => this.http.get<IncomeStats>('manager/stats/income', { year });
  /** The students who bring in the most in a year, or in a whole term. */
  topStudents = (of: { year: number } | { term_id: number }) =>
    this.http.get<TopStudents>('manager/stats/top-students', of);
}
