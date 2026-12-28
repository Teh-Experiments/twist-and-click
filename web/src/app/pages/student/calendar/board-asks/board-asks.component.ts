import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BulletinBoardService } from '../../../../core/bulletin-board.service';
import { countKey } from '../../../../shared/labels.utils';
import { UI } from '../../../../shared/ui.imports';

/** On Home, that someone interested in a post of theirs on the bulletin board waits for an answer. Nothing without any. */
@Component({
  selector: 'app-board-asks',
  imports: [UI, RouterLink],
  host: { class: 'block' },
  templateUrl: './board-asks.component.html',
  styleUrl: './board-asks.component.scss',
})
export class BoardAsksComponent {
  private readonly board = inject(BulletinBoardService);

  protected readonly n = computed(() => this.board.waiting().length);
  protected readonly countKey = countKey;

  constructor() {
    // The menu asks for it when the app opens; coming back to Home looks again.
    if (this.board.loaded()) void this.board.refreshQuietly();
  }
}
