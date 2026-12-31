import { Component, Injector, afterNextRender, computed, effect, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import { TermGoal } from '../../../core/models/engagement.model';
import { ProgressPeriod } from '../../../core/models/progress.model';
import { NotifyService } from '../../../core/notify.service';
import { StudentApiService } from '../../../core/student-api.service';
import { StudentBadgesService } from '../../../core/student-badges.service';
import { BadgeWallComponent } from '../../../shared/achievements/badge-wall/badge-wall.component';
import { BadgePinsComponent } from '../../../shared/achievements/badge-pins/badge-pins.component';
import { CelebrationComponent } from '../../../shared/achievements/celebration/celebration.component';
import { REMOVED } from '../../../shared/dialog-action.utils';
import { DialogService } from '../../../shared/dialog.service';
import { openForm } from '../../../shared/form-dialog/form-dialog.component';
import { loader } from '../../../shared/loader.utils';
import { countKey } from '../../../shared/labels.utils';
import { MyLevelsComponent } from '../../../shared/levels/my-levels/my-levels.component';
import { RingComponent } from '../../../shared/ui/ring/ring.component';
import { STAGE, UI } from '../../../shared/ui.imports';
import { ActivityGridComponent } from './activity-grid/activity-grid.component';
import { PersonalBestsComponent } from './personal-bests/personal-bests.component';
import { duration, legendStyles, percent } from './progress.utils';
import { StyleLegendComponent } from './style-legend/style-legend.component';
import { StyleMixComponent } from './style-mix/style-mix.component';
import { WeeklyBarsComponent } from './weekly-bars/weekly-bars.component';
import { ChallengeCardsComponent } from '../challenge-cards/challenge-cards.component';
import { TermCardData, TermCardDialogComponent } from '../term-card/term-card-dialog.component';
import { addressFilter, oneOf } from '../../../shared/address-filter.utils';

/**
 * The student's progress, like a gym app's, in two parts. The dark panel is
 * the period they pick (this term, this year or ever): a ring, its figures,
 * what they danced and, for a term, the term before beside it, their own
 * goal and a picture of the term to share. Under it, the school's challenges
 * they are part of, then
 * "their journey", which never changes with the period: the last twelve
 * weeks as a calendar and as bars, "my levels" (their level in each style,
 * role by role), their personal bests and, when the school has achievements on, their badges. A
 * class missed is shown as a plain fact, never as a fault.
 */
@Component({
  selector: 'app-student-progress-page',
  imports: [
    UI,
    STAGE,
    RingComponent,
    ActivityGridComponent,
    WeeklyBarsComponent,
    StyleLegendComponent,
    StyleMixComponent,
    MyLevelsComponent,
    PersonalBestsComponent,
    BadgePinsComponent,
    BadgeWallComponent,
    CelebrationComponent,
    ChallengeCardsComponent,
  ],
  templateUrl: './student-progress.component.html',
  styleUrl: './student-progress.component.scss',
})
export class StudentProgressComponent {
  private readonly api = inject(StudentApiService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);
  private readonly translate = inject(TranslateService);
  protected readonly badges = inject(StudentBadgesService);
  protected readonly countKey = countKey;
  private readonly route = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  private readonly dialogs = inject(DialogService);

  protected readonly periods: ProgressPeriod[] = ['term', 'year', 'all'];
  protected readonly period = addressFilter('period', oneOf(this.periods, 'term'));
  protected readonly progress = loader(
    () => this.period(),
    (period) => this.api.progress(period),
    { keep: true },
  );
  protected readonly data = computed(() => this.progress.value() ?? null);

  /** Nothing danced or missed yet, ever: the page has nothing to draw. */
  protected readonly fresh = computed(() => {
    const d = this.data();
    return !!d && d.bests.danced === 0 && d.activity.days.length === 0;
  });
  protected readonly hours = computed(() =>
    duration(this.data()?.summary.minutes ?? 0, this.language.current()),
  );
  /** The period's four figures, under the ring. */
  protected readonly figures = computed(() => {
    const s = this.data()?.summary;
    if (!s) return [];
    return [
      { label: 'progress.danced', value: s.danced },
      { label: 'progress.time', value: this.hours() },
      { label: 'progress.spots', value: s.spots },
      { label: 'progress.notices', value: s.notices },
    ];
  });
  /** Which colour is which style in the last weeks. */
  protected readonly legend = computed(() => {
    const d = this.data();
    return d ? legendStyles(d) : [];
  });
  /** This period beside the term before, figure by figure. */
  protected readonly compare = computed(() => {
    const d = this.data();
    if (!d?.previous) return null;
    const lang = this.language.current();
    return {
      name: d.previous.name,
      rows: [
        { label: 'progress.danced', now: d.summary.danced, before: d.previous.danced },
        {
          label: 'progress.ofYours',
          now: percent(d.summary.attendance),
          before: percent(d.previous.attendance),
        },
        {
          label: 'progress.time',
          now: duration(d.summary.minutes, lang),
          before: duration(d.previous.minutes, lang),
        },
      ],
    };
  });

  /** Their run of weeks now and their longest, among the personal bests, when achievements are on. */
  protected readonly runBest = computed(() => {
    const run = this.badges.board()?.run;
    this.language.follow();
    if (!run || run.longest === 0) return [];
    const weeks = (n: number) =>
      this.translate.instant(countKey('count.weeks', n), { n }) as string;
    return [
      {
        icon: 'iconoirFireFlame',
        label: this.translate.instant('progress.bests.run') as string,
        value: weeks(run.current),
        note: run.paused ? (this.translate.instant('progress.bests.paused') as string) : '',
      },
      {
        icon: 'iconoirTrophy',
        label: this.translate.instant('progress.bests.longestRun') as string,
        value: weeks(run.longest),
        note: '',
      },
    ];
  });

  constructor() {
    void this.badges.load();
    if (this.route.snapshot.fragment !== 'badges') return;
    // Coming from the home or the profile to see the badges: go to them once they are drawn.
    const arriving = effect(() => {
      if (!this.data() || !this.badges.board()) return;
      arriving.destroy();
      afterNextRender(() => document.getElementById('badges')?.scrollIntoView(), {
        injector: this.injector,
      });
    });
  }

  /** Set, change or remove their own goal of classes for this term. */
  protected async editGoal(goal: TermGoal): Promise<void> {
    const term = this.data()?.term;
    if (!term) return;
    const hint = this.translate.instant(countKey('goal.hint', goal.planned), {
      n: goal.planned,
    }) as string;
    const done = await openForm(this.dialogs, {
      title: this.translate.instant('goal.title', { term: term.name }) as string,
      fields: [{ key: 'classes', label: 'goal.classes', type: 'number', required: true, hint }],
      value: { classes: goal.classes ?? (goal.planned || 10) },
      save: (v: { classes: number }) => this.api.setGoal(term.id, Number(v.classes)),
      removeLabel: 'goal.remove',
      remove: goal.classes ? () => this.removeGoal(term.id) : undefined,
    });
    if (!done) return;
    this.notify.success(done === REMOVED ? 'goal.removed' : 'goal.saved');
    await this.progress.reload();
  }

  /** Nothing to ask: the goal can be set again. */
  private async removeGoal(term: number): Promise<boolean> {
    await this.api.setGoal(term, null);
    return true;
  }

  /** Their term as a picture to share or keep. */
  protected wrapUp(termId: number): void {
    void this.dialogs.open<unknown, TermCardData>(TermCardDialogComponent, { termId });
  }
}
