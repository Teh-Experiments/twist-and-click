import { NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmCardImports } from '@spartan-ng/helm/card';
import { HlmTooltip } from '@spartan-ng/helm/tooltip';
import { LanguageService } from '../../../core/language.service';
import { StyleLevels } from '../../../core/models/levels.model';
import { StudentApiService } from '../../../core/student-api.service';
import { LevelStairsComponent } from '../level-stairs/level-stairs.component';
import { levelViews } from '../levels.utils';

/**
 * "My levels": where the student stands in each dance style, role by role,
 * since someone can lead in an advanced class and follow in a beginners'
 * one. A tile per style in its colour; in it, a column per role with the
 * style's levels as a staircase filled up to theirs, the level's name and
 * since when. On the Progress page each role also lists the levels it went
 * through; on the profile it is a card with a link to that page. Draws
 * nothing for who has no classes yet.
 */
@Component({
  selector: 'app-my-levels',
  imports: [
    NgTemplateOutlet,
    RouterLink,
    NgIcon,
    TranslatePipe,
    HlmCardImports,
    HlmTooltip,
    LevelStairsComponent,
  ],
  host: { class: 'block empty:hidden' },
  templateUrl: './my-levels.component.html',
  styleUrl: './my-levels.component.scss',
})
export class MyLevelsComponent implements OnInit {
  private readonly api = inject(StudentApiService);
  private readonly language = inject(LanguageService);

  /** As a card of the profile: no paths, and a link to the Progress page. */
  readonly card = input(false);

  private readonly styles = signal<StyleLevels[]>([]);
  protected readonly views = computed(() => levelViews(this.styles(), this.language.current()));

  async ngOnInit(): Promise<void> {
    try {
      this.styles.set((await this.api.levels()).styles);
    } catch {
      // The page works without it.
    }
  }
}
