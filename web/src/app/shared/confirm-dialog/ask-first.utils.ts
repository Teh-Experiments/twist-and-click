import { HttpErrorResponse } from '@angular/common/http';
import { DialogService } from '../dialog.service';
import { ConfirmData, confirm } from './confirm-dialog.component';

/** What the API counted about the people a change touches (its RemovalImpact). */
export interface ChangeImpact {
  absences: number;
  spots: number;
  /** People who come to one of the dates only. */
  visitors: number;
  students: number;
  busy: number;
  /** Dates with a time or room of their own that go. */
  changed: number;
}

type Question = Omit<ConfirmData, 'message'>;

/**
 * Sends a change, and when the API answers that it takes something from people
 * (409 with confirm_required), shows what and sends it again once the manager
 * says yes. Resolves with the API's answer, or false when they say no. The question
 * can depend on what the API counted.
 */
export async function askFirst<T>(
  dialogs: DialogService,
  question: Question | ((impact: ChangeImpact) => Question),
  send: (confirmed: boolean) => Promise<T>,
): Promise<T | false> {
  try {
    return await send(false);
  } catch (err) {
    if (!(err instanceof HttpErrorResponse && err.status === 409 && err.error?.confirm_required))
      throw err;
    const { message, impact } = err.error;
    const asked = typeof question === 'function' ? question(impact) : question;
    if (!(await confirm(dialogs, { tone: 'danger', ...asked, message }))) return false;
    return send(true);
  }
}
