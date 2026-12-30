import { DOCUMENT } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { EventsApiService } from '../../../core/events-api.service';
import { LanguageService } from '../../../core/language.service';
import { SchoolEvent } from '../../../core/models/event.model';
import { SchoolClockService } from '../../../core/school-clock.service';
import { SessionService } from '../../../core/session.service';
import {
  eventDateLabel,
  lastDayOf,
  linkify,
  mapLink,
} from '../../../shared/events/event-dates.utils';
import { eventIcs } from '../../../shared/events/event-ics.utils';
import { kindInfo } from '../../../shared/events/event-kinds.config';
import { EventPosterComponent } from '../../../shared/events/event-poster/event-poster.component';
import { UI } from '../../../shared/ui.imports';
import { loader } from '../../../shared/loader.utils';
import { HttpErrorResponse } from '@angular/common/http';

/**
 * One event, for students and teachers: its poster, every date, the place
 * with a map link, the price, the text, the button to the school's sign-up
 * form or ticket page, and "Add to my calendar".
 */
@Component({
  selector: 'app-event-detail',
  imports: [UI, EventPosterComponent],
  templateUrl: './event-detail.component.html',
  styleUrl: './event-detail.component.scss',
})
export class EventDetailComponent {
  private readonly api = inject(EventsApiService);
  private readonly language = inject(LanguageService);
  private readonly clock = inject(SchoolClockService);
  private readonly session = inject(SessionService);
  private readonly document = inject(DOCUMENT);

  /** From the route. */
  readonly id = input.required<string>();

  /** Null when there is no such event, or not any more. */
  protected readonly found = loader(
    () => Number(this.id()),
    async (id): Promise<SchoolEvent | null> => {
      try {
        return (await this.api.get(id)).data;
      } catch (err) {
        if (err instanceof HttpErrorResponse && err.status === 404) return null;
        throw err;
      }
    },
    { whenBack: true },
  );
  protected readonly event = computed(() => this.found.value() ?? null);
  protected readonly today = this.clock.today;
  protected readonly back = computed(() => `/${this.session.user()?.role ?? 'student'}/events`);

  protected readonly kind = computed(() => kindInfo(this.event()?.kind ?? 'other'));
  /** The dates to come first, then the ones already over. */
  protected readonly dates = computed(() => {
    const lang = this.language.current();
    return (this.event()?.dates ?? [])
      .map((d) => ({
        ...d,
        label: eventDateLabel(d, lang),
        over: lastDayOf(d) < this.today(),
      }))
      .sort((a, b) => Number(a.over) - Number(b.over));
  });
  protected readonly place = computed(() => {
    const e = this.event();
    if (!e) return null;
    const name = e.room?.name ?? e.venue;
    return name || e.address ? { name, address: e.address, map: mapLink(e) } : null;
  });
  protected readonly text = computed(() => linkify(this.event()?.description ?? ''));
  protected readonly canAdd = computed(
    () =>
      !!this.event() &&
      this.event()!.state !== 'cancelled' &&
      this.dates().some((d) => !d.cancelled && !d.over),
  );

  /** Downloads the event's dates as a calendar file. */
  protected addToCalendar(): void {
    const e = this.event()!;
    const ics = eventIcs(
      e,
      this.clock.timezone(),
      this.document.location.hostname || 'twist-and-click',
      this.today(),
    );
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = this.document.createElement('a');
    a.href = url;
    a.download = `${e.name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'event'}.ics`;
    a.click();
    // Some browsers read it only after the click is over.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
