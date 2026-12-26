import { Component, input, linkedSignal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Recap } from '../../../core/models/recap.model';

/**
 * Plays a recap with the browser's own controls (full screen, speed). It has
 * no download button and no right-click menu, which only discourages copies.
 */
@Component({
  selector: 'app-recap-player',
  imports: [TranslatePipe],
  host: { class: 'block' },
  templateUrl: './recap-player.component.html',
  styleUrl: './recap-player.component.scss',
})
export class RecapPlayerComponent {
  readonly recap = input.required<Recap>();
  /** The browser could not load or play it; back to false when the video changes. */
  protected readonly failed = linkedSignal({ source: this.recap, computation: () => false });
}
