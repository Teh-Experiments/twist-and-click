import { Component, computed, inject, input } from '@angular/core';
import { LanguageService } from '../../../core/language.service';
import { dayParts } from '../../dates.utils';

/**
 * A day as a round tile: short weekday over the day number. With a tint it
 * takes that discipline's colour; today is in the school's colour.
 */
@Component({
  selector: 'app-date-circle',
  host: {
    '[class]': 'classes()',
    '[class.tint]': 'tint() !== null && !today() && !holiday()',
    '[style.--tint]': 'tint()',
  },
  templateUrl: './date-circle.component.html',
  styleUrl: './date-circle.component.scss',
})
export class DateCircleComponent {
  private readonly language = inject(LanguageService);

  /** YYYY-MM-DD */
  readonly date = input.required<string>();
  readonly tint = input<string | null>(null);
  readonly today = input(false);
  /** A day off: pink, whatever the classes. */
  readonly holiday = input(false);

  protected readonly parts = computed(() => dayParts(this.date(), this.language.current()));
  protected readonly classes = computed(() => {
    const colour = this.today()
      ? 'bg-primary text-primary-foreground'
      : this.holiday()
        ? 'bg-pink text-pink-ink'
        : this.tint() !== null
          ? 'bg-(--tint-tile) text-(--tint-ink)'
          : 'bg-muted text-muted-foreground';
    return `flex size-[3.25rem] shrink-0 flex-col items-center justify-center rounded-full leading-none ${colour}`;
  });
}
