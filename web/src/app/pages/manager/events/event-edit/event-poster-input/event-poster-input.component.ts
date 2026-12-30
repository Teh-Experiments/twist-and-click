import { Component, inject, input, output } from '@angular/core';
import { EventKind } from '../../../../../core/models/event.model';
import { NotifyService } from '../../../../../core/notify.service';
import { SessionService } from '../../../../../core/session.service';
import { EventPosterComponent } from '../../../../../shared/events/event-poster/event-poster.component';
import { UI } from '../../../../../shared/ui.imports';
import { shrinkImage } from '../../../../../shared/shrink-image.utils';
import { POSTER_IMAGE } from './poster.config';

/**
 * The poster on the event form: the current one (or the kind's coloured
 * block), a button to pick a new image, which the browser shrinks before
 * sending, and one to take it away.
 */
@Component({
  selector: 'app-event-poster-input',
  imports: [UI, EventPosterComponent],
  templateUrl: './event-poster-input.component.html',
  styleUrl: './event-poster-input.component.scss',
})
export class EventPosterInputComponent {
  private readonly notify = inject(NotifyService);

  /** The public demo takes no pictures. */
  protected readonly demo = inject(SessionService).demo;

  /** What is shown now: the saved poster, a new one, or none. */
  readonly src = input<string | null>(null);
  readonly kind = input.required<EventKind>();
  /** A new poster as a data URL, or null to take it away. */
  readonly picked = output<string | null>();

  protected async pick(event: Event): Promise<void> {
    const field = event.target as HTMLInputElement;
    const file = field.files?.[0];
    field.value = '';
    if (!file) return;
    try {
      this.picked.emit(await shrinkImage(file, POSTER_IMAGE));
    } catch {
      this.notify.failed('events.form.badPoster');
    }
  }
}
