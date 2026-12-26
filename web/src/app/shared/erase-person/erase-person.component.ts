import { Component, booleanAttribute, inject, input, output } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { NotifyService } from '../../core/notify.service';
import { DialogService } from '../dialog.service';
import { withPassword } from '../password-prompt.utils';
import { UI } from '../ui.imports';
import { ErasePersonService } from './erase-person.service';

/**
 * For managers: a button that deletes what the school keeps about someone
 * whose account is deactivated (name, email, phone, notes, requests), as the
 * person can ask for. Their classes and attendance stay in the counts under
 * "Deleted person". It cannot be undone, so it asks for the manager's password.
 */
@Component({
  selector: 'app-erase-person',
  imports: [UI],
  host: { class: 'block' },
  templateUrl: './erase-person.component.html',
  styleUrl: './erase-person.component.scss',
})
export class ErasePersonComponent {
  private readonly api = inject(ErasePersonService);
  private readonly dialogs = inject(DialogService);
  private readonly notify = inject(NotifyService);
  private readonly translate = inject(TranslateService);

  readonly user = input.required<{ id: number; name: string }>();
  /** They teach: the question also says what happens to their classes. */
  readonly teaches = input(false, { transform: booleanAttribute });
  /** Says above the button what it does. */
  readonly help = input(false, { transform: booleanAttribute });
  /** The data is gone: the person is no longer in the lists. */
  readonly done = output<void>();

  protected async erase(): Promise<void> {
    const { id, name } = this.user();
    const erased = await withPassword(
      this.dialogs,
      {
        title: this.translate.instant('erasePerson.title', { name }),
        hint: this.teaches() ? 'erasePerson.teacherMessage' : 'erasePerson.message',
        submitLabel: 'erasePerson.confirm',
        danger: true,
      },
      (password) => this.api.erase(id, password),
    );
    if (!erased) return;
    this.notify.success('erasePerson.done');
    this.done.emit();
  }
}
