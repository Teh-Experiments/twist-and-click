import { Component, computed, inject, input } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { LanguageService } from '../../../../core/language.service';
import { ProgressWeek } from '../../../../core/models/progress.model';
import { countKey } from '../../../../shared/labels.utils';
import { BarWeek, weeklyBars } from '../progress.utils';

/**
 * Classes danced in each of the last weeks, as columns stacked by dance
 * style in the styles' own colours, each with its number on top. Pointing
 * at a week says how many classes of each style it had; the same words are
 * a list for screen readers.
 */
@Component({
  selector: 'app-weekly-bars',
  imports: [HlmTooltip],
  host: { class: 'block' },
  templateUrl: './weekly-bars.component.html',
  styleUrl: './weekly-bars.component.scss',
})
export class WeeklyBarsComponent {
  private readonly language = inject(LanguageService);

  private readonly translate = inject(TranslateService);

  readonly weeks = input.required<ProgressWeek[]>();
  /** The student's styles, for their names. */
  readonly styles = input<{ id: number; name: string; colour?: string | null }[]>([]);

  protected readonly bars = computed(() =>
    weeklyBars(this.weeks(), this.language.current(), this.styles()).map((bar) => ({
      ...bar,
      tip: this.tip(bar),
    })),
  );

  /** "Week of 28 Sept: 3 classes (Lindy hop 2, Balboa 1)". */
  private tip(bar: BarWeek): string {
    const t = (key: string, params?: object) => this.translate.instant(key, params) as string;
    const total = t(countKey('progress.classes', bar.danced), { n: bar.danced });
    const parts = bar.pieces
      .map((p) => `${p.name ?? t('progress.legend.recovery')} ${p.danced}`)
      .join(', ');
    return `${t('progress.weekOf', { date: bar.label })}: ${total}${bar.pieces.length ? ` (${parts})` : ''}`;
  }
}
