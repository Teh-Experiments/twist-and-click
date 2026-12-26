import { Component, computed, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { StudentProgress, StyleCount } from '../../../../core/models/progress.model';
import { countKey } from '../../../../shared/labels.utils';
import { duration, styleTint } from '../progress.utils';

/**
 * What the student danced in the period: a bar per dance style, the most
 * danced first, and how their classes split between the roles.
 */
@Component({
  selector: 'app-style-mix',
  imports: [TranslatePipe],
  host: { class: 'flex flex-col gap-4' },
  templateUrl: './style-mix.component.html',
  styleUrl: './style-mix.component.scss',
})
export class StyleMixComponent {
  private readonly language = inject(LanguageService);

  readonly styles = input.required<StyleCount[]>();
  readonly roles = input.required<StudentProgress['roles']>();
  /** Drawn on the dark panel of the period: lighter tracks and secondary text. */
  readonly onStage = input(false);

  /**
   * A colour per role. The dark panel is dark in both themes, so there the
   * colours are fixed and light instead of the theme's.
   */
  protected readonly roleColours = computed(() =>
    this.onStage()
      ? ['bg-[oklch(0.84_0.08_240)]', 'bg-[oklch(0.84_0.08_0)]', 'bg-[oklch(0.84_0.08_160)]']
      : ['bg-sky-strong', 'bg-pink-strong', 'bg-mint-strong'],
  );
  protected readonly muted = computed(() =>
    this.onStage() ? 'text-stage-muted' : 'text-muted-foreground',
  );

  private readonly most = computed(() => Math.max(1, ...this.styles().map((s) => s.danced)));
  protected readonly rows = computed(() =>
    this.styles().map((s) => ({
      ...s,
      tint: styleTint(s),
      width: (s.danced / this.most()) * 100,
      time: duration(s.minutes, this.language.current()),
    })),
  );
  /** The roles they danced, each with its share; empty when their classes have no roles. */
  protected readonly split = computed(() => {
    const roles = this.roles();
    const total = roles.leader + roles.follower + roles.both;
    return (['leader', 'follower', 'both'] as const)
      .filter((r) => roles[r] > 0)
      .map((r) => ({ role: r, danced: roles[r], share: (roles[r] / total) * 100 }));
  });
  protected readonly countKey = countKey;
}
