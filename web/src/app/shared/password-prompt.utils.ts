import { DialogService } from './dialog.service';
import { Saved, openForm } from './form-dialog/form-dialog.component';

/** What the dialog says: its title, why the password is asked and what its button does. */
export interface PasswordPrompt {
  title: string;
  /** Under the password field: what is about to happen. */
  hint: string;
  submitLabel: string;
  /** For something that deletes or replaces data. */
  danger?: boolean;
}

/**
 * Asks a manager for their own password before something that takes the
 * school's data out or cannot be undone, so an unlocked computer is not
 * enough. The dialog stays open, with the server's words, while the password
 * is wrong. Resolves with what the action returned, or undefined if cancelled.
 */
export function withPassword<R>(
  dialogs: DialogService,
  prompt: PasswordPrompt,
  action: (password: string) => Promise<R>,
): Promise<Saved<R> | undefined> {
  return openForm(dialogs, {
    title: prompt.title,
    fields: [
      {
        key: 'current_password',
        label: 'managers.yourPassword',
        type: 'password',
        required: true,
        hint: prompt.hint,
      },
    ],
    submitLabel: prompt.submitLabel,
    danger: prompt.danger,
    save: (v: { current_password: string }) => action(v.current_password),
  });
}
