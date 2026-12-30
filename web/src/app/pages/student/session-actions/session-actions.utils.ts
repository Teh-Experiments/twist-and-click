import { inject } from '@angular/core';
import { AvailableSpot, StudentSession } from '../../../core/school.model';
import { StudentApiService } from '../../../core/student-api.service';
import { actionRunner } from '../../../shared/action-runner.utils';
import { confirm } from '../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../shared/dialog.service';
import { keepFocus } from '../../../shared/keep-focus.utils';
import { AwayDialogComponent } from '../away/away-dialog/away-dialog.component';
import { sessionTexts } from './session-texts.utils';

/** See sessionActions(). */
export type SessionActions = ReturnType<typeof sessionActions>;

/**
 * What a student does about the dates of their classes, from any page that
 * shows them: say they can't come, take that back, take or give back an open
 * spot, or say they'll be away. The buttons (`busy`) wait until `reload` has
 * brought the page up to date, and the keyboard goes to what took their place.
 * Call it in a field initialiser.
 */
export function sessionActions(reload: () => Promise<unknown>) {
  const api = inject(StudentApiService);
  const dialogs = inject(DialogService);
  const texts = sessionTexts();
  const action = actionRunner(reload);
  const keepingFocus = (work: () => Promise<unknown>): Promise<void> =>
    keepFocus(async () => void (await work()), true);

  return {
    busy: action.busy,

    report: (s: StudentSession) =>
      keepingFocus(async () => {
        const yes = await confirm(dialogs, {
          title: texts.question('absences.confirmTitle', s),
          message: texts.whatFollows(s),
          confirm: 'absences.confirm',
        });
        if (yes)
          await action.run(
            () => api.reportAbsence(s.id),
            // The deadline can pass while the question is on screen.
            ({ data }) => (data.late ? 'absences.reportedLate' : 'absences.reported'),
          );
      }),

    withdraw: (s: { id: number }) =>
      keepingFocus(() => action.run(() => api.withdrawAbsence(s.id), 'absences.withdrawn')),

    /** Asks first: which class it is, and that it uses no recovery. */
    take: (spot: AvailableSpot) =>
      keepingFocus(async () => {
        const yes = await confirm(dialogs, {
          title: texts.question('spots.takeTitle', spot),
          message: 'spots.takeHelp',
          confirm: 'spots.takeIt',
        });
        if (yes) await action.run(() => api.takeSpot(spot.id), 'spots.taken');
      }),

    release: (s: { id: number }) =>
      keepingFocus(async () => {
        const yes = await confirm(dialogs, {
          title: 'spots.release',
          message: 'spots.releaseConfirm',
          confirm: 'spots.release',
        });
        if (yes) await action.run(() => api.releaseMySpot(s.id), 'spots.released');
      }),

    /** One notice for all their classes between two dates. */
    goAway: () =>
      keepingFocus(async () => {
        // Sent by the dialog: only the page is left to bring up to date.
        if (await dialogs.open<boolean>(AwayDialogComponent, {}))
          await action.run(async () => undefined);
      }),
  };
}
