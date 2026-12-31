import { askFirst } from '../confirm-dialog/ask-first.utils';
import { DialogService } from '../dialog.service';

/**
 * Takes an absence notice away, for a manager or a teacher. The API asks
 * first when the student has used the recovery it gave, or when someone
 * covers their place.
 */
export async function removeNotice(
  dialogs: DialogService,
  send: (confirmed: boolean) => Promise<unknown>,
): Promise<unknown> {
  return askFirst(
    dialogs,
    { title: 'session.removeAbsence', confirm: 'session.removeAbsence' },
    send,
  );
}
