import { Signal, WritableSignal, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AddressService } from '../../core/address.service';
import { LanguageService } from '../../core/language.service';
import { SchoolClockService } from '../../core/school-clock.service';
import { addDays, formatDate, fromIsoDate, startOfWeek, toIsoDate } from '../dates.utils';

/** The week a calendar shows, and the day chosen in it on phones. */
export interface ShownWeek {
  /** Its Monday. */
  readonly start: Signal<string>;
  readonly end: Signal<string>;
  readonly selected: WritableSignal<string>;
  /** "15 Dec 2026 – 21 Dec 2026". */
  readonly label: Signal<string>;
  /** By whole weeks: -7 or 7 days. */
  move(days: number): void;
  /** The week of a day, with that day open on phones; today if left out. */
  goTo(day?: string): void;
}

/** A real day of this century: the API has no weeks further off, and no school has classes there. */
function isDay(text: string): boolean {
  return /^20\d{2}-\d{2}-\d{2}$/.test(text) && toIsoDate(fromIsoDate(text)) === text;
}

/**
 * Starts on this week, by the school's clock. The day chosen is kept in the
 * address (?day=), so coming back to the calendar finds the same week.
 */
export function shownWeek(): ShownWeek {
  const { today } = inject(SchoolClockService);
  const language = inject(LanguageService);
  const address = inject(AddressService);
  const route = inject(ActivatedRoute);
  const asked = route.snapshot.queryParamMap.get('day') ?? '';
  const first = isDay(asked) ? asked : today();
  const start = signal(startOfWeek(first));
  const selected = signal(first);
  let written = first;
  effect(() => {
    const day = selected();
    if (day === written) return;
    written = day;
    address.write({ day: day === today() ? null : day });
  });
  const label = (day: string) =>
    formatDate(day, language.current(), { day: 'numeric', month: 'short', year: 'numeric' });
  const end = computed(() => addDays(start(), 6));
  return {
    start: start.asReadonly(),
    end,
    selected,
    label: computed(() => `${label(start())} – ${label(end())}`),
    move(days) {
      start.update((day) => addDays(day, days));
      selected.update((day) => addDays(day, days));
    },
    goTo(day = today()) {
      start.set(startOfWeek(day));
      selected.set(day);
    },
  };
}
