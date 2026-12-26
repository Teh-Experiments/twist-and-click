import { Component } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { DialogService, injectDialogData, injectDialogRef } from '../dialog.service';

export interface ConfirmData {
  title: string;
  message?: string;
  confirm?: string;
  /** The button that leaves things as they are, when "Cancel" would read as doing it. */
  dismiss?: string;
  /** "danger" for actions that remove or cancel something. Delete confirmations default to it. */
  tone?: 'default' | 'danger';
}

/** Yes/no dialog. Texts are translation keys or already translated strings. */
@Component({
  selector: 'app-confirm-dialog',
  // The dialog frame spaces its direct children; this host is its only child.
  host: { class: 'flex flex-col gap-6' },
  imports: [HlmButton, HlmDialogImports, TranslatePipe],
  templateUrl: './confirm-dialog.component.html',
  styleUrl: './confirm-dialog.component.scss',
})
export class ConfirmDialogComponent {
  protected readonly data = injectDialogData<ConfirmData>();
  protected readonly ref = injectDialogRef<boolean>();
  protected readonly danger = this.data.tone ? this.data.tone === 'danger' : !this.data.confirm;
}

export function confirm(dialogs: DialogService, data: ConfirmData): Promise<boolean> {
  return dialogs.open<boolean>(ConfirmDialogComponent, data, 'sm').then((r) => r === true);
}
