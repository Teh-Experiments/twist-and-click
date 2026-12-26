import { Component, OnInit, inject, signal } from '@angular/core';
import { TermWrapUp } from '../../../../core/models/engagement.model';
import { StudentApiService } from '../../../../core/student-api.service';
import { DialogService } from '../../../../shared/dialog.service';
import { countKey } from '../../../../shared/labels.utils';
import { UI } from '../../../../shared/ui.imports';
import { TermCardData, TermCardDialogComponent } from '../term-card-dialog.component';

/**
 * On a student's Home, near the end of a term and the month after it: their
 * term in one picture, to keep or share. Draws nothing the rest of the time.
 */
@Component({
  selector: 'app-term-offer',
  imports: [UI],
  templateUrl: './term-offer.component.html',
  styleUrl: './term-offer.component.scss',
})
export class TermOfferComponent implements OnInit {
  private readonly api = inject(StudentApiService);
  private readonly dialogs = inject(DialogService);

  protected readonly offer = signal<TermWrapUp | null>(null);
  protected readonly countKey = countKey;

  async ngOnInit(): Promise<void> {
    try {
      const w = await this.api.termSummary();
      if (w.offered && w.summary.danced > 0) this.offer.set(w);
    } catch {
      // A nice-to-have: Home works without it.
    }
  }

  open(): void {
    void this.dialogs.open<unknown, TermCardData>(TermCardDialogComponent, {
      termId: this.offer()!.term.id,
    });
  }
}
