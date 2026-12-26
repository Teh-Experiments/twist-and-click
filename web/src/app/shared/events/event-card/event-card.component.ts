import { Component, computed, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../core/language.service';
import { SchoolEvent } from '../../../core/models/event.model';
import { UI } from '../../ui.imports';
import { eventDateLabel, moreDates } from '../event-dates.utils';
import { kindInfo } from '../event-kinds.config';
import { EventPosterComponent } from '../event-poster/event-poster.component';

/**
 * An event on a list: its poster, kind, name, next date and place. A series
 * shows its next date and how many more follow; an event with no dates yet
 * has a dashed border. Links to the event's page when given a link.
 */
@Component({
  selector: 'app-event-card',
  imports: [UI, RouterLink, NgTemplateOutlet, EventPosterComponent],
  host: { class: 'block' },
  templateUrl: './event-card.component.html',
  styleUrl: './event-card.component.scss',
})
export class EventCardComponent {
  private readonly language = inject(LanguageService);

  readonly event = input.required<SchoolEvent>();
  readonly today = input.required<string>();
  /** The event's page; none for a preview. */
  readonly link = input<string | null>(null);
  /** Published since the reader last looked. */
  readonly fresh = input(false);
  /** Managers see the state of each event. */
  readonly showState = input(false);

  protected readonly kind = computed(() => kindInfo(this.event().kind));
  protected readonly place = computed(() => this.event().room?.name ?? this.event().venue);
  protected readonly when = computed(() => {
    const e = this.event();
    const d = e.next ?? (e.past ? e.dates[e.dates.length - 1] : e.dates[0]);
    return d ? eventDateLabel(d, this.language.current()) : null;
  });
  protected readonly more = computed(() => moreDates(this.event(), this.today()));
}
