import { Injectable, inject } from '@angular/core';
import { DialogService } from '../../../shared/dialog.service';
import { AwayDialogComponent } from './away-dialog/away-dialog.component';

/** "I'll be away", from Home, My classes and My absences. */
@Injectable({ providedIn: 'root' })
export class AwayService {
  private readonly dialogs = inject(DialogService);

  /** Whether notices were sent, so the page loads again. */
  async open(): Promise<boolean> {
    return (await this.dialogs.open<boolean>(AwayDialogComponent, {})) === true;
  }
}
