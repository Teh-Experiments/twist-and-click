import { TestBed } from '@angular/core/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { holiday, inHours, studentSession } from '../../../../testing/fixtures';
import { StudentCalendarService } from './student-calendar.service';

describe('StudentCalendarService', () => {
  let service: StudentCalendarService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
    });
    service = TestBed.inject(StudentCalendarService);
  });

  it('shows the next two weeks, or a whole month', () => {
    expect(service.range('upcoming', '2026-12-18', '2026-12-01')).toEqual([
      '2026-12-18',
      '2026-12-31',
    ]);
    expect(service.range('month', '2026-12-18', '2027-02-01')).toEqual([
      '2027-02-01',
      '2027-02-28',
    ]);
  });

  it('moves a month forwards and back', () => {
    expect(service.shiftMonth('2026-12-01', 1)).toBe('2027-01-01');
    expect(service.shiftMonth('2026-12-01', -12)).toBe('2025-12-01');
  });

  it('keeps only days with a class or a holiday', () => {
    const days = service.agenda(
      [studentSession({ date: '2026-12-22' }), studentSession({ id: 2, date: '2026-12-22' })],
      [holiday({ starts_on: '2026-12-24', ends_on: '2026-12-25' })],
      '2026-12-21',
      '2026-12-27',
    );
    expect(days.map((d) => [d.date, d.sessions.length, d.holiday])).toEqual([
      ['2026-12-22', 2, null],
      ['2026-12-24', 0, 'Christmas'],
      ['2026-12-25', 0, 'Christmas'],
    ]);
  });

  it('finds the next class that is on, not over and not paused', () => {
    const next = service.next([
      studentSession({ id: 1, ends_at: inHours(-1) }),
      studentSession({ id: 2, status: 'cancelled' }),
      studentSession({ id: 4, paused: true }),
      studentSession({ id: 3 }),
    ]);
    expect(next?.id).toBe(3);
  });

  it('warns when less than two days are left to report', () => {
    expect(service.deadlineSoon(studentSession({ deadline: inHours(30) }))).toBe(true);
    expect(service.deadlineSoon(studentSession({ deadline: inHours(72) }))).toBe(false);
  });

  it('describes the deadline before and after it passes', () => {
    expect(service.deadlineText(studentSession(), 'UTC')).toBe('absences.deadlineHint');
    expect(service.deadlineText(studentSession({ deadline: inHours(-1) }), 'UTC')).toBe(
      'absences.deadlinePassed',
    );
  });

  it('asks a different question once it is late', () => {
    expect(service.reportMessage(studentSession(), 'UTC')).toBe('absences.confirmInTime');
    expect(service.reportMessage(studentSession({ deadline: inHours(-1) }), 'UTC')).toBe(
      'absences.confirmLate',
    );
  });

  it('does not promise to withdraw a notice that pays for a recovery used already', () => {
    const owed = { recovery_owed: true };
    expect(service.reportMessage(studentSession(owed), 'UTC')).toBe('absences.confirmOwed');
    expect(service.reportMessage(studentSession({ ...owed, deadline: inHours(-1) }), 'UTC')).toBe(
      'absences.confirmLate',
    );
  });

  it('names the class and the day, and says a partner will be told', () => {
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('es', {
      absences: {
        confirmTitle: '{{class}} | {{day}} | {{time}}',
        confirmPartner: 'Se lo diremos a {{name}}',
      },
    });
    const s = studentSession({ date: '2026-12-22', start: '20:00' });
    expect(service.reportTitle(s)).toContain(`${s.class.discipline.name} · ${s.class.level.name}`);
    expect(service.reportTitle(s)).toContain('22');
    expect(service.reportTitle(s)).toContain('| 20:00');
    const withPartner = (coming: boolean | null) =>
      service.reportMessage(studentSession({ partner: { name: 'Olivia', coming } }), 'UTC');
    expect(withPartner(true)).toContain('Se lo diremos a Olivia');
    expect(withPartner(false)).not.toContain('Olivia');
  });
});
