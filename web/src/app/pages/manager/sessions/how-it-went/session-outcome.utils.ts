import { ClassSessionStats, ClassStatsDetail, SessionDetail } from '../../../../core/school.model';
import { formatDate } from '../../../../shared/dates.utils';
import { LinePoint } from '../../../../shared/ui/line-chart/line-chart.component';

/** How a date that has started went, against the rest of the term. */
export interface SessionOutcome {
  row: ClassSessionStats;
  /** Share of the students expected who came; null when nobody was expected. */
  attendance: number | null;
  /** The class's attendance over the term's dates held. */
  average: number | null;
  /** Its place among the term's dates, from the lowest attendance (ties share it). */
  position: number;
  count: number;
  /** Open spots that opened, were taken and stayed empty. */
  offered: number;
  taken: number;
  empty: number;
  /** The term's dates, this one marked. */
  points: LinePoint[];
}

const rate = (r: ClassSessionStats) => (r.expected ? (r.expected - r.absences) / r.expected : null);

/** How this date went, from its class's statistics for the term; null if it is not among the dates held. */
export function sessionOutcome(
  s: SessionDetail,
  stats: ClassStatsDetail,
  lang: string,
): SessionOutcome | null {
  const row = stats.sessions.find((r) => r.id === s.id);
  if (!row) return null;
  const attendance = rate(row);
  const lower = stats.sessions.filter((r) => {
    const other = rate(r);
    return other !== null && attendance !== null && other < attendance;
  }).length;
  return {
    row,
    attendance,
    average: stats.totals.attendance,
    position: lower + 1,
    count: stats.sessions.length,
    offered: row.spots_offered,
    taken: row.spots_taken,
    empty: Math.max(0, row.spots_offered - row.spots_taken),
    points: stats.sessions.map((r) => ({
      label: formatDate(r.date, lang, { day: 'numeric', month: 'short' }),
      value: rate(r),
      id: r.id,
      marked: r.id === s.id,
    })),
  };
}
