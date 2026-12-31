import { inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import { SchoolClockService } from '../../../core/school-clock.service';
import { ClassSession, StudentSession } from '../../../core/school.model';
import { formatDate, formatInstant, relativeFrom } from '../../../shared/dates.utils';
import { classTitle } from '../../../shared/labels.utils';
import { inTime } from './session-choice.utils';

/**
 * What a student reads about a date of a class before they do something about
 * it: the deadline to say they can't come, and the questions asked first.
 * Call it in a field initialiser.
 */
export function sessionTexts() {
  const translate = inject(TranslateService);
  const language = inject(LanguageService);
  const clock = inject(SchoolClockService);
  const instant = (iso: string) => formatInstant(iso, language.current(), clock.timezone());

  return {
    /** Until when they can say it, and how long that is from now, or that it has passed. */
    deadline: (s: StudentSession): string =>
      inTime(s, clock.now())
        ? translate.instant('absences.deadlineHint', {
            deadline: instant(s.deadline),
            left: relativeFrom(s.deadline, language.current(), clock.now()),
          })
        : translate.instant('absences.deadlinePassed', { deadline: instant(s.deadline) }),

    /** A question that names a class and its date. */
    question: (key: string, s: ClassSession): string =>
      translate.instant(key, {
        class: classTitle(s.class),
        day: formatDate(s.date, language.current(), {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
        }),
        time: s.start,
      }),

    /**
     * What follows from a notice: whether it is still in time, that it pays
     * for a recovery used beforehand, and that a partner is told.
     */
    whatFollows: (s: StudentSession): string => {
      const follows = !inTime(s, clock.now())
        ? 'absences.confirmLate'
        : s.recovery_owed
          ? 'absences.confirmOwed'
          : 'absences.confirmInTime';
      const text: string = translate.instant(follows, { deadline: instant(s.deadline) });
      return s.partner?.coming
        ? `${text} ${translate.instant('absences.confirmPartner', { name: s.partner.name })}`
        : text;
    },
  };
}
