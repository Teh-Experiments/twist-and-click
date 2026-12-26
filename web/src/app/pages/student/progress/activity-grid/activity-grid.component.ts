import { Component, ElementRef, computed, inject, input, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { StudentProgress } from '../../../../core/models/progress.model';
import { formatDate, weekdayNames } from '../../../../shared/dates.utils';
import { dayByKey } from './grid-keys.utils';
import { DaySlice, GridDay, activityGrid } from '../progress.utils';

/**
 * The last twelve weeks as a calendar of small squares, one column per week:
 * a day danced is filled in its dance style's colour, a day missed is an
 * outline, a holiday is grey. A day with two classes or more splits into
 * one stripe per class, so it shows how many and of which styles. The legend under it tells the three apart in a
 * neutral colour; which colour is which style is said beside the calendar.
 * Picking a day lists what happened on it. For the keyboard it is one stop:
 * the arrows go from day to day.
 */
@Component({
  selector: 'app-activity-grid',
  imports: [TranslatePipe],
  host: { class: 'block' },
  templateUrl: './activity-grid.component.html',
  styleUrl: './activity-grid.component.scss',
})
export class ActivityGridComponent {
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  readonly activity = input.required<StudentProgress['activity']>();

  protected readonly weeks = computed(() => activityGrid(this.activity(), this.language.current()));
  /** M, T, W... down the side. */
  protected readonly weekdays = computed(() =>
    weekdayNames(this.language.current(), 'short').map((d) => d.charAt(0)),
  );
  protected readonly picked = signal<GridDay | null>(null);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** The days that can be picked, the first one first. */
  private readonly days = computed(() =>
    this.weeks().flatMap((w) =>
      w.days.filter((d) => !d.future && d.state !== 'empty').map((d) => d.date),
    ),
  );
  private readonly reached = signal<string | null>(null);
  /** The one day Tab stops at: where the arrows left it, else the last one. */
  protected readonly stop = computed(() => {
    const [days, reached] = [this.days(), this.reached()];
    return reached && days.includes(reached) ? reached : days.at(-1);
  });

  /** The arrow keys, Home and End go from day to day. */
  protected move(event: KeyboardEvent): void {
    const to = dayByKey(this.days(), this.stop(), event.key);
    if (!to) return;
    event.preventDefault();
    this.reached.set(to);
    this.host.nativeElement.querySelector<HTMLElement>(`button[data-day="${to}"]`)?.focus();
  }

  protected pick(day: GridDay): void {
    this.reached.set(day.date);
    this.picked.set(this.picked()?.date === day.date ? null : day);
  }

  protected dayLabel(date: string): string {
    return formatDate(date, this.language.current(), {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  }

  /** A square's look: split into stripes, or one colour for what happened. */
  protected cellClass(day: GridDay): string {
    if (day.slices.length) return 'flex-col gap-[1.5px]';
    if (day.state === 'holiday') return 'bg-muted-foreground/25';
    if (day.state === 'missed') {
      return 'border-2 ' + (day.tint === null ? 'border-primary' : 'border-(--tint-fill)');
    }
    return day.tint === null ? 'bg-primary' : 'bg-(--tint-fill)';
  }

  /** A stripe: filled when danced, an outline when missed, the school's colour for a recovery. */
  protected sliceClass(slice: DaySlice): string {
    if (slice.danced) return slice.tint === null ? 'bg-primary' : 'bg-(--tint-fill)';
    return 'border-[1.5px] ' + (slice.tint === null ? 'border-primary' : 'border-(--tint-fill)');
  }

  /** What a square says to a screen reader: the day and what happened, as its colours show. */
  protected describe(day: GridDay): string {
    const text = (key: string) => this.translate.instant('progress.' + key) as string;
    const what = day.items.map((item) => {
      const outcome = item.kind === 'spot' ? 'kind.spot' : 'outcome.' + item.outcome;
      return `${item.discipline?.name ?? text('kind.recovery')}, ${text(outcome)}`;
    });
    if (day.holiday) what.push(`${text('legend.holiday')}, ${day.holiday}`);
    return `${this.dayLabel(day.date)}: ${what.join('; ')}`;
  }
}
