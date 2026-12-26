import { Component, computed, inject, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { PersonalBests } from '../../../../core/models/progress.model';
import { formatDate } from '../../../../shared/dates.utils';
import { countKey } from '../../../../shared/labels.utils';
import { duration, percent } from '../progress.utils';

interface Best {
  icon: string;
  label: string;
  value: string;
  note: string;
}

/**
 * The student's marks so far: since when they dance, all their classes and
 * hours, their busiest week and their best term. `extra` adds marks from
 * elsewhere, such as the longest run of weeks.
 */
@Component({
  selector: 'app-personal-bests',
  imports: [NgIcon],
  host: { class: 'block' },
  templateUrl: './personal-bests.component.html',
  styleUrl: './personal-bests.component.scss',
})
export class PersonalBestsComponent {
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);

  readonly bests = input.required<PersonalBests>();
  readonly extra = input<Best[]>([]);

  protected readonly rows = computed<Best[]>(() => {
    const b = this.bests();
    const lang = this.language.current();
    const t = (key: string, params?: object) => this.translate.instant(key, params) as string;
    const rows: Best[] = [];
    if (b.since)
      rows.push({
        icon: 'iconoirCalendar',
        label: t('progress.bests.since'),
        value: formatDate(b.since, lang, { month: 'long', year: 'numeric' }),
        note: '',
      });
    rows.push({
      icon: 'iconoirMusicDoubleNote',
      label: t('progress.bests.total'),
      value: t(countKey('progress.classes', b.danced), { n: b.danced }),
      note: duration(b.minutes, lang),
    });
    rows.push(...this.extra());
    if (b.busiest_week)
      rows.push({
        icon: 'iconoirFlash',
        label: t('progress.bests.busiestWeek'),
        value: t(countKey('progress.classes', b.busiest_week.danced), {
          n: b.busiest_week.danced,
        }),
        note: t('progress.weekOf', {
          date: formatDate(b.busiest_week.week, lang, {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
        }),
      });
    if (b.best_term)
      rows.push({
        icon: 'iconoirMedal',
        label: t('progress.bests.bestTerm'),
        value: b.best_term.name,
        note: t('progress.bests.ofClasses', { percent: percent(b.best_term.attendance) }),
      });
    return rows;
  });
}
