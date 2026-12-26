import { Component, booleanAttribute, inject, input, output } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { confirm } from '../confirm-dialog/confirm-dialog.component';
import { DialogService } from '../dialog.service';
import { UI } from '../ui.imports';
import { TwoFactorOffService } from './two-factor-off.service';
import { actionRunner } from '../action-runner.utils';

/**
 * For managers: a button that turns off the two-step login of a student or
 * teacher who changed phone and cannot get in. Asks first, because someone
 * with a stolen password would ask the school for the same.
 */
@Component({
  selector: 'app-two-factor-off',
  imports: [UI],
  host: { class: 'block' },
  templateUrl: './two-factor-off.component.html',
  styleUrl: './two-factor-off.component.scss',
})
export class TwoFactorOffComponent {
  private readonly api = inject(TwoFactorOffService);
  private readonly dialogs = inject(DialogService);
  private readonly translate = inject(TranslateService);

  readonly user = input.required<{ id: number; name: string }>();
  /** Says above the button what they log in with. */
  readonly help = input(false, { transform: booleanAttribute });
  /** It is off: time to load the person again. */
  readonly done = output<void>();

  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;

  protected async turnOff(): Promise<void> {
    const { id, name } = this.user();
    const ok = await confirm(this.dialogs, {
      title: this.translate.instant('twoFactorOff.title', { name }),
      message: 'twoFactorOff.message',
      confirm: 'twoFactorOff.confirm',
      tone: 'danger',
    });
    if (!ok) return;
    if (await this.action.run(() => this.api.turnOff(id), 'twoFactorOff.done')) this.done.emit();
  }
}
