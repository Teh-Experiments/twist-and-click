import { Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { EventKind } from '../../../core/models/event.model';
import { SOFT } from '../../ui/tone.utils';
import { kindInfo } from '../event-kinds.config';

/**
 * An event's poster, filling its box; without one, a block in the kind's
 * colour with its icon, so every event card has a picture.
 */
@Component({
  selector: 'app-event-poster',
  imports: [NgIcon],
  host: { class: 'relative block overflow-hidden' },
  templateUrl: './event-poster.component.html',
  styleUrl: './event-poster.component.scss',
})
export class EventPosterComponent {
  readonly src = input<string | null>(null);
  readonly kind = input.required<EventKind>();
  /** Text for the image; empty for a poster that only decorates a card. */
  readonly alt = input('');
  /** Show the whole poster (event page) instead of filling the box (cards). */
  readonly contain = input(false);

  protected readonly info = computed(() => kindInfo(this.kind()));
  protected readonly fill = computed(() => SOFT[this.info().tone]);
}
