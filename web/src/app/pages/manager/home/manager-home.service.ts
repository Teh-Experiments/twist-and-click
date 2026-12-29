import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import {
  DashboardAttention,
  DashboardSession,
  TeacherAwayDate,
  TermChangeLeft,
  WaitlistPlace,
} from '../../../core/school.model';
import { formatDate, formatInstant } from '../../../shared/dates.utils';
import { className, countKey, weeklyStart } from '../../../shared/labels.utils';
import { sessionStatus } from '../../../shared/sessions/session-status.utils';
import { StatusTone } from '../../../shared/ui/status-badge/status-badge.component';

export interface AttentionItem {
  tone: StatusTone;
  icon: string;
  text: string;
  detail?: string;
  link: string | unknown[];
  query?: Record<string, string>;
}

export interface UpcomingDay {
  date: string;
  label: string;
  sessions: DashboardSession[];
  /** All the day's classes are off for this holiday; shown as one line. */
  holiday: string | null;
}

/** Turns the dashboard data into what the manager's Today shows. */
@Injectable({ providedIn: 'root' })
export class ManagerHomeService {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);

  /** The days after today, one entry per day, in the order the sessions come. */
  upcomingDays(sessions: DashboardSession[], today: string, lang: string): UpcomingDay[] {
    const days: UpcomingDay[] = [];
    for (const s of sessions) {
      if (s.date === today) continue;
      let day = days.find((d) => d.date === s.date);
      if (!day) {
        day = {
          date: s.date,
          label: formatDate(s.date, lang, { weekday: 'long', day: 'numeric', month: 'long' }),
          sessions: [],
          holiday: null,
        };
        days.push(day);
      }
      day.sessions.push(s);
    }
    for (const day of days) {
      const names = new Set(
        day.sessions.map((s) => (s.cancel_reason === 'holiday' ? s.holiday?.name : null)),
      );
      if (names.size === 1 && !names.has(null) && !names.has(undefined))
        day.holiday = [...names][0]!;
    }
    return days;
  }

  /**
   * What needs the manager, most urgent first: today's classes, those without
   * their teacher, things about the whole school, then the other classes of
   * the next days. One row per
   * class with everything about it, and a link to where it is fixed.
   */
  attention(
    sessions: DashboardSession[],
    extra: DashboardAttention | null,
    today: string,
  ): AttentionItem[] {
    const away = extra?.teachers_away ?? [];
    const rows = sessions
      .filter((s) => s.status === 'scheduled' && Date.parse(s.ends_at) > this.clock.now())
      .map((s) => ({
        s,
        item: this.classRow(
          s,
          today,
          away.filter((a) => a.session_id === s.id),
        ),
        away: away.some((a) => a.session_id === s.id),
      }))
      .filter((r): r is typeof r & { item: AttentionItem } => r.item !== null);
    const byUrgency = (list: typeof rows) => [
      ...list.filter((r) => r.item.tone === 'danger').map((r) => r.item),
      ...list.filter((r) => r.item.tone !== 'danger').map((r) => r.item),
    ];
    return [
      ...byUrgency(rows.filter((r) => r.s.date === today)),
      ...byUrgency(rows.filter((r) => r.away && r.s.date !== today)),
      ...this.awayRows(away.filter((a) => !rows.some((r) => r.s.id === a.session_id))),
      ...this.schoolRows(extra),
      ...byUrgency(rows.filter((r) => !r.away && r.s.date !== today)),
    ];
  }

  /** Dates further ahead whose teacher can't come: the sooner the school knows, the better. */
  private awayRows(away: TeacherAwayDate[]): AttentionItem[] {
    return away.map((a) => ({
      tone: 'danger',
      icon: 'iconoirUserXmark',
      text: `${this.day(a.date, 'short')}, ${a.start} · ${a.class}`,
      detail: this.translate.instant('dashboard.teacherAway', { name: a.teacher }),
      link: ['/manager/sessions', a.session_id],
    }));
  }

  /** What is wrong with one class: no teacher, short of a role or roles nobody has said, open spots not taken, late notices. */
  private classRow(
    s: DashboardSession,
    today: string,
    away: TeacherAwayDate[],
  ): AttentionItem | null {
    const t = (key: string, params?: object) => this.translate.instant(key, params);
    const status = sessionStatus(s, s.counts);
    // Short of a role, or with students whose role nobody has said.
    const uneven = status && status.tone !== 'success' ? status : null;
    const missing = uneven?.tone === 'danger';
    const details = away.map((a) => t('dashboard.teacherAway', { name: a.teacher }) as string);
    if (uneven) details.push(t(uneven.key, uneven.params));
    if (s.open_spots) {
      details.push(
        t('dashboard.spotsUntaken', {
          n: s.open_spots.count,
          role: t('roles.' + s.open_spots.role),
        }),
      );
    }
    if (s.counts.absent.late) {
      details.push(t('dashboard.lateNotices', { n: s.counts.absent.late }));
    }
    if (!details.length) return null;
    return {
      tone: missing || away.length ? 'danger' : 'warning',
      icon: away.length
        ? 'iconoirUserXmark'
        : uneven
          ? 'iconoirWarningTriangle'
          : s.open_spots
            ? 'iconoirFlash'
            : 'iconoirClock',
      text: `${this.when(s, today)} · ${className(s.class)}`,
      detail: details.join(' · '),
      link: ['/manager/sessions', s.id],
    };
  }

  /** The change of term, places that someone waits for, invitations not accepted and email that is not set up. */
  private schoolRows(extra: DashboardAttention | null): AttentionItem[] {
    const t = (key: string, params?: object) => this.translate.instant(key, params);
    const items: AttentionItem[] = [];
    if (extra?.term_change) items.push(this.termRow(extra.term_change));
    items.push(...(extra?.waitlist ?? []).map((w) => this.placeRow(w)));
    if (extra?.pending_invitations) {
      items.push({
        tone: 'warning',
        icon: 'iconoirMail',
        text: t(countKey('dashboard.pendingInvitations', extra.pending_invitations), {
          n: extra.pending_invitations,
        }),
        detail: t(countKey('dashboard.pendingInvitationsHelp', extra.pending_invitations)),
        link: '/manager/students',
        query: { filter: 'pending' },
      });
    }
    if (extra && !extra.mail_configured) {
      items.push({
        tone: 'warning',
        icon: 'iconoirMailOpen',
        text: t('dashboard.mailMissing'),
        detail: t('dashboard.mailMissingHelp'),
        link: '/manager/settings',
        query: { section: 'email' },
      });
    }
    return items;
  }

  /** A class with a free place and someone on its waiting list. */
  private placeRow(w: WaitlistPlace): AttentionItem {
    const t = (key: string, params?: object) => this.translate.instant(key, params) as string;
    return {
      tone: 'warning',
      icon: 'iconoirUserPlus',
      text: t(countKey('waitlist.place', w.free), { n: w.free, class: w.class }),
      detail: [
        weeklyStart(w, this.language.current()),
        w.term.name,
        t(countKey('waitlist.count', w.waiting), { n: w.waiting }),
      ].join(' · '),
      link: '/manager/enrolments',
      query: { inTerm: String(w.term.id), openClass: String(w.class_id) },
    };
  }

  /** The term is ending: what is left of the change to the next one. */
  private termRow(left: TermChangeLeft): AttentionItem {
    const t = (key: string, params?: object) => this.translate.instant(key, params) as string;
    const details: string[] = [];
    if (!left.next) details.push(t('dashboard.termChange.noNext'));
    if (left.unanswered)
      details.push(
        t(countKey('dashboard.termChange.unanswered', left.unanswered), { n: left.unanswered }),
      );
    if (left.to_enrol)
      details.push(
        t(countKey('dashboard.termChange.toEnrol', left.to_enrol), { n: left.to_enrol }),
      );
    const ended = left.ends_on < this.clock.today();
    return {
      tone: 'warning',
      icon: 'iconoirRepeat',
      text: t(ended ? 'dashboard.termChange.ended' : 'dashboard.termChange.ends', {
        term: left.term,
        date: formatDate(left.ends_on, this.language.current(), { day: 'numeric', month: 'long' }),
      }),
      detail: details.join(' · '),
      link: '/manager/enrolments/term-change',
    };
  }

  /** Absences, late notices and whether students can still report in time. */
  quietLine(s: DashboardSession, timezone: string): string {
    const t = (key: string, params?: object) => this.translate.instant(key, params);
    const parts: string[] = [];
    const absent = s.counts.absent.total;
    if (absent) {
      parts.push(t(absent === 1 ? 'dashboard.absenceOne' : 'dashboard.absences', { n: absent }));
      if (s.counts.absent.late) parts.push(t('dashboard.lateCount', { n: s.counts.absent.late }));
    } else {
      parts.push(t('dashboard.noAbsences'));
    }
    const deadline = formatInstant(s.deadline, this.language.current(), timezone, {
      hour: '2-digit',
      minute: '2-digit',
    });
    parts.push(
      Date.parse(s.deadline) > this.clock.now()
        ? t('dashboard.deadlineOpen', { time: deadline })
        : t('dashboard.deadlineClosed'),
    );
    return parts.join(' · ');
  }

  /** "Today 19:00" or "Tue 22, 19:00". */
  private when(s: DashboardSession, today: string): string {
    if (s.date === today) return `${this.translate.instant('dashboard.today')} ${s.start}`;
    return `${this.day(s.date)}, ${s.start}`;
  }

  /** "Tue 22", or "Tue 22 Dec". */
  private day(date: string, month?: 'short'): string {
    return formatDate(date, this.language.current(), { weekday: 'short', day: 'numeric', month });
  }
}
