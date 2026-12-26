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

/** Says that it was saved and who hears of it; the texts are `key` plus Told or MailOff. */
export function sayTold(
  notify: NotifyService,
  translate: TranslateService,
  key: string,
  told: Told | null,
): void {
  if (!told) notify.success('common.saved');
  else if (!told.mail_configured) notify.error(null, key + 'MailOff');
  else if (!told.sent && !told.teachers) notify.success('told.nobody');
  else notify.success(key + 'Told', { who: toldWho(told, translate) });
}
