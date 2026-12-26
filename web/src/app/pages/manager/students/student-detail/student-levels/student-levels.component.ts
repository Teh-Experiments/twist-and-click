import { Component, computed, inject, input } from '@angular/core';
import { LanguageService } from '../../../../../core/language.service';
import { StyleLevels } from '../../../../../core/models/levels.model';
import { LevelStairsComponent } from '../../../../../shared/levels/level-stairs/level-stairs.component';
import { levelViews } from '../../../../../shared/levels/levels.utils';
import { UI } from '../../../../../shared/ui.imports';

/**
 * A student's levels at a glance, for managers: a line per dance style and,
 * in it, a pill per role with the level's name and the style's levels as
 * small stairs. The same levels the student sees in "My levels", smaller.
 * Draws nothing for a student without classes.
 */
@Component({
  selector: 'app-student-levels',
  imports: [UI, LevelStairsComponent],
  host: { class: 'block empty:hidden' },
  templateUrl: './student-levels.component.html',
  styleUrl: './student-levels.component.scss',
})
export class StudentLevelsComponent {
  private readonly language = inject(LanguageService);

  readonly styles = input.required<StyleLevels[]>();
  protected readonly views = computed(() => levelViews(this.styles(), this.language.current()));
}
