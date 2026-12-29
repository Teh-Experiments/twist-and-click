import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { AvailableSpot, ClassSession, Holiday, StudentSession } from '../../../core/school.model';
import {
  addDays,
  formatDate,
  formatInstant,
  fromIsoDate,
  relativeFrom,
  toIsoDate,
} from '../../../shared/dates.utils';
import { classTitle } from '../../../shared/labels.utils';

export interface AgendaDay {
  date: string;
  holiday: string | null;
  sessions: StudentSession[];
}

export type CalendarView = 'upcoming' | 'month';

/** How many days ahead the Home list shows. */
export const UPCOMING_DAYS = 14;

/** The student's Home: which days to show, and the absence deadlines in words. */
@Injectable({ providedIn: 'root' })
export class StudentCalendarService {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);

  /** First and last day of the list: the next two weeks, or the whole month shown. */
  range(view: CalendarView, today: string, month: string): [string, string] {
    if (view === 'upcoming') return [today, addDays(today, UPCOMING_DAYS - 1)];
    const d = fromIsoDate(month);
    return [month, toIsoDate(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12))];
  }

  /** The first day of the month `months` away from the given one. */
  shiftMonth(month: string, months: number): string {
    const d = fromIsoDate(month);
    d.setDate(1);
    d.setMonth(d.getMonth() + months);
    return toIsoDate(d);
  }

  /** Only the days that have a class, a holiday or one of the given event days. */
  agenda(
    sessions: StudentSession[],
    holidays: Holiday[],
    from: string,
    to: string,
    eventDays: ReadonlySet<string> = new Set(),
  ): AgendaDay[] {
    const days: AgendaDay[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const daySessions = sessions.filter((s) => s.date === d);
      const holiday = holidays.find((h) => h.starts_on <= d && h.ends_on >= d)?.name ?? null;
      if (daySessions.length || holiday || eventDays.has(d))
        days.push({ date: d, holiday, sessions: daySessions });
    }
    return days;
  }

  isOver(s: Pick<StudentSession, 'ends_at'>): boolean {
    return Date.parse(s.ends_at) <= this.clock.now();
  }

  /** The next class that hasn't ended and isn't cancelled. */
  next(sessions: StudentSession[]): StudentSession | undefined {
    return sessions.find((s) => s.status === 'scheduled' && !s.paused && !this.isOver(s));
  }

  inTime(s: StudentSession): boolean {
    return Date.parse(s.deadline) > this.clock.now();
  }

  /** Amber once fewer than two days are left to report in time. */
  deadlineSoon(s: StudentSession): boolean {
    return Date.parse(s.deadline) - this.clock.now() < 48 * 3600 * 1000;
  }

  deadlineText(s: StudentSession, timezone: string): string {
    const lang = this.language.current();
    const deadline = formatInstant(s.deadline, lang, timezone);
    return this.inTime(s)
      ? this.translate.instant('absences.deadlineHint', {
          deadline,
          left: relativeFrom(s.deadline, lang, this.clock.now()),
        })
      : this.translate.instant('absences.deadlinePassed', { deadline });
  }

  /** The question asked before reporting an absence: which class, and when. */
  reportTitle(s: StudentSession): string {
    return this.title('absences.confirmTitle', s);
  }

  /** The question asked before taking an open spot. */
  takeTitle(s: AvailableSpot): string {
    return this.title('spots.takeTitle', s);
  }

  /** A question that names a class and its date. */
  private title(key: string, s: ClassSession): string {
    const day = { weekday: 'long', day: 'numeric', month: 'long' } as const;
    return this.translate.instant(key, {
      class: classTitle(s.class),
      day: formatDate(s.date, this.language.current(), day),
      time: s.start,
    });
  }

  /**
   * What follows from the notice: whether it is still in time, that it pays
   * for a recovery used beforehand, and that a partner is told.
   */
  reportMessage(s: StudentSession, timezone: string): string {
    const text: string = this.translate.instant(
      !this.inTime(s)
        ? 'absences.confirmLate'
        : s.recovery_owed
          ? 'absences.confirmOwed'
          : 'absences.confirmInTime',
      {
        deadline: formatInstant(s.deadline, this.language.current(), timezone),
      },
    );
    return s.partner?.coming
      ? `${text} ${this.translate.instant('absences.confirmPartner', { name: s.partner.name })}`
      : text;
  }
}
