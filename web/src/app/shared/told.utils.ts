import { TranslateService } from '@ngx-translate/core';
import { NotifyService } from '../core/notify.service';
import { countKey } from './labels.utils';

/** How many people a change is news to. */
export interface Told {
  sent: number;
  teachers?: number;
  mail_configured: boolean;
}

/** "3 students and 1 teacher": each counted on its own, and without the ones there are none of. */
function toldWho({ sent, teachers = 0 }: Told, translate: TranslateService): string {
  const students = translate.instant(countKey('told.students', sent), { n: sent });
  const staff = translate.instant(countKey('told.teachers', teachers), { n: teachers });
  if (!teachers) return students;
  return sent ? translate.instant('told.both', { students, teachers: staff }) : staff;
}

/**
 * Says that it was saved and who hears of it; the text is `key` plus Told.
 * That the school has no email account was said before (TellBoxComponent).
 */
export function sayTold(
  notify: NotifyService,
  translate: TranslateService,
  key: string,
  told: Told | null,
): void {
  if (told?.sent || told?.teachers) notify.success(key + 'Told', { who: toldWho(told, translate) });
  else notify.success(told?.mail_configured ? 'told.nobody' : 'common.saved');
}
