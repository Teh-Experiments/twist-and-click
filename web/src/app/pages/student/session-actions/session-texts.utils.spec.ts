import { TestBed } from '@angular/core/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { SessionService } from '../../../core/session.service';
import { inHours, studentSession } from '../../../../testing/fixtures';
import { sessionTexts } from './session-texts.utils';

describe('sessionTexts', () => {
  let texts: ReturnType<typeof sessionTexts>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
    });
    texts = TestBed.runInInjectionContext(() => sessionTexts());
  });

  it('describes the deadline before and after it passes', () => {
    expect(texts.deadline(studentSession())).toBe('absences.deadlineHint');
    expect(texts.deadline(studentSession({ deadline: inHours(-1) }))).toBe(
      'absences.deadlinePassed',
    );
  });

  it("says the deadline at the school's hour, wherever the device is", () => {
    TestBed.inject(TranslateService).setTranslation('es', {
      absences: { deadlinePassed: '{{deadline}}' },
    });
    const school = TestBed.inject(SessionService).school;
    const at = (timezone: string) => {
      school.set({ timezone } as ReturnType<typeof school>);
      return texts.deadline(studentSession({ deadline: '2026-01-10T12:00:00Z' }));
    };
    expect(at('Europe/Madrid')).toContain('13:00');
    expect(at('America/New_York')).toContain('7:00');
  });

  it('asks a different question once it is late', () => {
    expect(texts.whatFollows(studentSession())).toBe('absences.confirmInTime');
    expect(texts.whatFollows(studentSession({ deadline: inHours(-1) }))).toBe(
      'absences.confirmLate',
    );
  });

  it('does not promise to withdraw a notice that pays for a recovery used already', () => {
    const owed = { recovery_owed: true };
    expect(texts.whatFollows(studentSession(owed))).toBe('absences.confirmOwed');
    expect(texts.whatFollows(studentSession({ ...owed, deadline: inHours(-1) }))).toBe(
      'absences.confirmLate',
    );
  });

  it('names the class and the day, and says a partner will be told', () => {
    TestBed.inject(TranslateService).setTranslation('es', {
      absences: {
        confirmTitle: '{{class}} | {{day}} | {{time}}',
        confirmPartner: 'Se lo diremos a {{name}}',
      },
    });
    const s = studentSession({ date: '2026-12-22', start: '20:00' });
    const question = texts.question('absences.confirmTitle', s);
    expect(question).toContain(`${s.class.discipline.name} · ${s.class.level.name}`);
    expect(question).toContain('22');
    expect(question).toContain('| 20:00');
    const withPartner = (coming: boolean | null) =>
      texts.whatFollows(studentSession({ partner: { name: 'Olivia', coming } }));
    expect(withPartner(true)).toContain('Se lo diremos a Olivia');
    expect(withPartner(false)).not.toContain('Olivia');
  });
});
