import { Injectable, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { TermWrapUp } from '../../../core/models/engagement.model';
import { countKey } from '../../../shared/labels.utils';
import { duration } from '../progress/progress.utils';
import { CardText } from './term-card.utils';

/** What a student's term card says, in their language. */
@Injectable({ providedIn: 'root' })
export class TermCardService {
  private readonly translate = inject(TranslateService);

  texts(w: TermWrapUp, lang: string): CardText {
    const t = (key: string, p: Record<string, unknown> = {}) =>
      this.translate.instant(key, p) as string;
    const first = w.name.split(' ')[0];
    const weeks = w.longest_run;
    const badges = w.badges.length;
    const tiles = [
      { value: duration(w.summary.minutes, lang), label: t('wrapUp.time') },
      w.top_style
        ? { value: w.top_style.name, label: t('wrapUp.topStyle') }
        : { value: String(w.summary.spots), label: t('wrapUp.spots') },
      { value: t(countKey('wrapUp.weeks', weeks), { n: weeks }), label: t('wrapUp.run') },
      badges
        ? { value: String(badges), label: t(countKey('wrapUp.badges', badges)) }
        : { value: String(w.summary.spots), label: t('wrapUp.spots') },
    ];
    return {
      school: w.school,
      eyebrow: t(w.term.finished ? 'wrapUp.eyebrow' : 'wrapUp.eyebrowSoFar'),
      title: t('wrapUp.title', { name: first, term: w.term.name }),
      hero: String(w.summary.danced),
      heroLabel: t(countKey('wrapUp.danced', w.summary.danced)),
      tiles,
      note: w.goal
        ? t(countKey(w.goal.reached ? 'wrapUp.goalReached' : 'wrapUp.goal', w.goal.classes), {
            n: w.goal.classes,
          })
        : null,
    };
  }
}
