import { Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { LanguageService } from '../../../../core/language.service';
import { MyClass } from '../../../../core/models/student-classes.model';
import { formatDate } from '../../../../shared/dates.utils';
import { DateMark, markOf } from '../classes.utils';

/** The look of each date, in the colour of the class (the element around needs the tint class). */
const LOOK: Record<DateMark, string> = {
  danced: 'bg-(--tint-fill)',
  missed: 'border-2 border-(--tint-fill)',
  cancelled: 'bg-muted-foreground/25',
  away: 'border-muted-foreground/60 border-2 border-dashed',
  ahead: 'bg-(--tint-tile)',
};

/**
 * Every date of a class in the term as a row of small squares: danced,
 * missed, cancelled, away or still ahead. Without dates it is the legend.
 */
@Component({
  selector: 'app-date-strip',
  imports: [TranslatePipe, HlmTooltip],
  host: { class: 'block' },
  templateUrl: './date-strip.component.html',
  styleUrl: './date-strip.component.scss',
})
export class DateStripComponent {
  private readonly language = inject(LanguageService);

  readonly dates = input<MyClass['dates']>();

  protected readonly look = LOOK;
  protected readonly marks = Object.keys(LOOK) as DateMark[];
  protected readonly squares = computed(() =>
    (this.dates() ?? []).map((d) => ({
      id: d.id,
      mark: markOf(d.state),
      day: formatDate(d.date, this.language.current(), { day: 'numeric', month: 'short' }),
    })),
  );
  /** The strip in words, for screen readers. */
  protected readonly counts = computed(() => {
    const count = (mark: DateMark) => this.squares().filter((s) => s.mark === mark).length;
    return { danced: count('danced'), missed: count('missed'), left: count('ahead') };
  });
}
