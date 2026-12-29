import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { counts, dashboardSession, inHours } from '../../../../testing/fixtures';
import { ManagerHomeService } from './manager-home.service';

describe('ManagerHomeService', () => {
  let service: ManagerHomeService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
    });
    service = TestBed.inject(ManagerHomeService);
  });

  describe('upcomingDays', () => {
    it('groups the sessions after today by day', () => {
      const days = service.upcomingDays(
        [
          dashboardSession({ id: 1, date: '2026-12-18' }),
          dashboardSession({ id: 2, date: '2026-12-19' }),
          dashboardSession({ id: 3, date: '2026-12-19' }),
          dashboardSession({ id: 4, date: '2026-12-21' }),
        ],
        '2026-12-18',
        'en',
      );
      expect(days.map((d) => [d.date, d.sessions.length])).toEqual([
        ['2026-12-19', 2],
        ['2026-12-21', 1],
      ]);
      expect(days[0].label).toContain('December');
      expect(days[0].holiday).toBeNull();
    });

    it('names the holiday when it cancels every class of a day', () => {
      const off = { cancel_reason: 'holiday' as const, holiday: { id: 1, name: 'Christmas' } };
      const days = service.upcomingDays(
        [
          dashboardSession({ date: '2026-12-25', ...off }),
          dashboardSession({ date: '2026-12-25', ...off }),
          dashboardSession({ date: '2026-12-26', ...off }),
          dashboardSession({ date: '2026-12-26' }),
        ],
        '2026-12-18',
        'en',
      );
      expect(days[0].holiday).toBe('Christmas');
      expect(days[1].holiday).toBeNull();
    });
  });

  describe('attention', () => {
    it('puts classes without their teacher before the school rows, those further ahead too', () => {
      const away = (session_id: number, date: string) => ({
        session_id,
        date,
        start: '19:00',
        class: 'Lindy Hop Beginners',
        teacher: 'Lucía',
      });
      const later = dashboardSession({ id: 6, date: '2026-12-20' });
      const items = service.attention(
        [later],
        {
          pending_invitations: 2,
          mail_configured: true,
          teachers_away: [away(6, '2026-12-20'), away(90, '2027-01-20')],
        },
        '2026-12-18',
      );
      expect(items.map((i) => [i.icon, i.tone])).toEqual([
        ['iconoirUserXmark', 'danger'],
        ['iconoirUserXmark', 'danger'],
        ['iconoirMail', 'warning'],
      ]);
      expect(items.map((i) => i.link).slice(0, 2)).toEqual([
        ['/manager/sessions', 6],
        ['/manager/sessions', 90],
      ]);
      expect(items[0].detail).toBe('dashboard.teacherAway');
      expect(items[1].text).toContain('ene');
    });

    it('has one row per class with all about it, the ones short of a role first', () => {
      const items = service.attention(
        [
          dashboardSession({
            id: 5,
            date: '2026-12-18',
            counts: counts({ absent: { leader: 0, follower: 1, both: 0, total: 1, late: 1 } }),
          }),
          dashboardSession({
            id: 1,
            date: '2026-12-18',
            open_spots: { role: 'follower', count: 2 },
            counts: counts({
              absent: { leader: 0, follower: 1, both: 0, total: 1, late: 1 },
              missing: { role: 'follower', count: 1 },
            }),
          }),
          dashboardSession({
            id: 2,
            date: '2026-12-19',
            counts: counts({ missing: { role: 'leader', count: 2 } }),
          }),
          dashboardSession({
            id: 3,
            date: '2026-12-19',
            open_spots: { role: 'leader', count: 1 },
          }),
        ],
        { pending_invitations: 1, mail_configured: true },
        '2026-12-18',
      );
      // Today's classes, the whole school's things, then the next days.
      expect(items.map((i) => [i.icon, i.detail])).toEqual([
        [
          'iconoirWarningTriangle',
          'dashboard.missingFollower · dashboard.spotsUntaken · dashboard.lateNotices',
        ],
        ['iconoirClock', 'dashboard.lateNotices'],
        ['iconoirMail', 'dashboard.pendingInvitationsHelp.one'],
        ['iconoirWarningTriangle', 'dashboard.missingLeader'],
        ['iconoirFlash', 'dashboard.spotsUntaken'],
      ]);
      expect(items[0].text).toBe('dashboard.today 19:00 · Lindy Hop Beginners');
      expect(items[3].text).toMatch(/, 19:00 · Lindy Hop Beginners$/);
      expect(items[0].link).toEqual(['/manager/sessions', 1]);
      expect(items[2].text).toBe('dashboard.pendingInvitations.one');
    });

    it('warns of students without a role, less loudly than of a role that is short', () => {
      const enrolled = { leader: 5, follower: 5, both: 0, total: 11 };
      const [row] = service.attention(
        [dashboardSession({ date: '2026-12-18', counts: counts({ enrolled }) })],
        null,
        '2026-12-18',
      );
      expect(row).toMatchObject({
        tone: 'warning',
        icon: 'iconoirWarningTriangle',
        detail: 'dashboard.withoutRole.one',
      });
    });

    it('skips cancelled, finished and unpartnered classes', () => {
      const items = service.attention(
        [
          dashboardSession({
            status: 'cancelled',
            counts: counts({ missing: { role: 'leader', count: 1 } }),
          }),
          dashboardSession({
            ends_at: inHours(-1),
            counts: counts({ missing: { role: 'leader', count: 1 } }),
          }),
          dashboardSession({
            class: {
              ...dashboardSession().class,
              discipline: { id: 2, name: 'Tango', partnered: false },
            },
            counts: counts({ missing: { role: 'leader', count: 1 } }),
          }),
        ],
        null,
        '2026-12-18',
      );
      expect(items).toEqual([]);
    });

    it('says what is left of a change of term', () => {
      const left = {
        term: 'Autumn',
        ends_on: '2099-12-31',
        next: null,
        unanswered: 1,
        to_enrol: 2,
      };
      const row = (over: object) =>
        service.attention(
          [],
          { pending_invitations: 0, mail_configured: true, term_change: { ...left, ...over } },
          '2026-12-18',
        )[0];
      expect(row({})).toMatchObject({
        text: 'dashboard.termChange.ends',
        detail:
          'dashboard.termChange.noNext · dashboard.termChange.unanswered.one · dashboard.termChange.toEnrol.other',
        link: '/manager/enrolments/term-change',
      });
      expect(row({ ends_on: '2020-01-31', next: 'Winter', to_enrol: 0 })).toMatchObject({
        text: 'dashboard.termChange.ended',
        detail: 'dashboard.termChange.unanswered.one',
      });
    });

    it('names the classes with a free place that someone waits for', () => {
      const place = {
        class_id: 10,
        class: 'Lindy Beginners',
        weekday: 1,
        starts_at: '19:00',
        term: { id: 8, name: 'Winter' },
        free: 1,
        waiting: 2,
      };
      const [row] = service.attention(
        [],
        { pending_invitations: 0, mail_configured: true, waitlist: [place] },
        '2026-12-18',
      );
      expect(row).toMatchObject({
        text: 'waitlist.place.one',
        link: '/manager/enrolments',
        query: { inTerm: '8', openClass: '10' },
      });
      expect(row.detail).toContain('19:00 · Winter · waitlist.count.other');
    });

    it('adds pending invitations and a missing email account', () => {
      const items = service.attention(
        [],
        { pending_invitations: 3, mail_configured: false },
        '2026-12-18',
      );
      expect(items).toEqual([
        expect.objectContaining({ link: '/manager/students', query: { filter: 'pending' } }),
        expect.objectContaining({ link: '/manager/settings', query: { section: 'email' } }),
      ]);
    });
  });

  describe('quietLine', () => {
    it('says there are no absences and until when students can report', () => {
      expect(service.quietLine(dashboardSession(), 'UTC')).toBe(
        'dashboard.noAbsences · dashboard.deadlineOpen',
      );
    });

    it('counts absences and late ones, and when the deadline has passed', () => {
      const one = dashboardSession({
        deadline: inHours(-1),
        counts: counts({ absent: { leader: 1, follower: 0, both: 0, total: 1, late: 0 } }),
      });
      expect(service.quietLine(one, 'UTC')).toBe('dashboard.absenceOne · dashboard.deadlineClosed');
      const many = dashboardSession({
        counts: counts({ absent: { leader: 1, follower: 2, both: 0, total: 3, late: 1 } }),
      });
      expect(service.quietLine(many, 'UTC')).toBe(
        'dashboard.absences · dashboard.lateCount · dashboard.deadlineOpen',
      );
    });
  });
});
