import { Injectable, inject } from '@angular/core';
import { SetupApiService } from '../../../core/setup-api.service';
import { Term, TermInput } from '../../../core/school.model';
import { askFirst } from '../../../shared/confirm-dialog/ask-first.utils';
import { DialogService } from '../../../shared/dialog.service';

/**
 * Changes and deletes terms, saying first what the students would lose. Both
 * resolve with false when the manager stops there.
 */
@Injectable({ providedIn: 'root' })
export class TermSavingService {
  private readonly api = inject(SetupApiService);
  private readonly dialogs = inject(DialogService);

  update(id: number, term: TermInput): Promise<Term | false> {
    return askFirst(
      this.dialogs,
      { title: 'timetable.removesTitle', confirm: 'timetable.removesConfirm' },
      (yes) => this.api.updateTerm(id, yes ? { ...term, confirm: true } : term),
    );
  }

  remove(id: number): Promise<unknown> {
    return askFirst(
      this.dialogs,
      { title: 'setup.term.deleteConfirm', confirm: 'common.delete' },
      (yes) => this.api.deleteTerm(id, yes),
    );
  }
}
