import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { LanguageService } from '../../../core/language.service';
import { Challenge } from '../../../core/models/engagement.model';
import { SchoolClockService } from '../../../core/school-clock.service';
import { StudentApiService } from '../../../core/student-api.service';
import { formatDate } from '../../../shared/dates.utils';
import { countKey } from '../../../shared/labels.utils';
import { UI } from '../../../shared/ui.imports';
import { MeterComponent } from '../../../shared/ui/meter/meter.component';

/** Days from one local date to another. */
function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/**
 * The school's challenges a student is part of, on their Home and Progress:
 * how far everyone has got together and their own part. Nobody is ranked.
 * Draws nothing when there is none.
 */
@Component({
  selector: 'app-challenge-cards',
  imports: [UI, MeterComponent],
  templateUrl: './challenge-cards.component.html',
  styleUrl: './challenge-cards.component.scss',
})
export class ChallengeCardsComponent implements OnInit {
  private readonly api = inject(StudentApiService);
  private readonly language = inject(LanguageService);
  private readonly today = inject(SchoolClockService).today;

  protected readonly countKey = countKey;
  protected readonly list = signal<Challenge[]>([]);

  protected readonly cards = computed(() => {
    const lang = this.language.current();
    const today = this.today();
    const day = (d: string) => formatDate(d, lang, { day: 'numeric', month: 'long' });
    return this.list().map((c) => {
      const left = daysBetween(today, c.ends_on) + 1;
      return {
        c,
        done: c.total >= c.target,
        when:
          c.state === 'upcoming'
            ? { key: 'challenges.startsOn', n: 0, date: day(c.starts_on) }
            : c.state === 'ended'
              ? { key: 'challenges.endedOn', n: 0, date: day(c.ends_on) }
              : { key: countKey('challenges.daysLeft', left), n: left, date: '' },
      };
    });
  });

  async ngOnInit(): Promise<void> {
    try {
      this.list.set((await this.api.challenges()).data);
    } catch {
      // A nice-to-have: the page works without it.
    }
  }
}
