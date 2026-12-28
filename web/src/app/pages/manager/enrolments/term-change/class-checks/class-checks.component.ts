import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../../core/language.service';
import { ClassSummary, ClassWithCounts } from '../../../../../core/school.model';
import { countKey, weeklyTime } from '../../../../../shared/labels.utils';
import { UI } from '../../../../../shared/ui.imports';
import { placesText } from '../../full-class/full-class.utils';
import { AddedLater, ClassCheck } from '../term-change.utils';

/**
 * What to look at in the new term's classes: those short of a role, with few
 * students or with too many, the partner requests waiting and who joined a
 * class too late to go on in it with the rest. Each row opens Enrolments at
 * the class.
 */
@Component({
  selector: 'app-class-checks',
  imports: [UI, RouterLink],
  host: { class: 'block' },
  templateUrl: './class-checks.component.html',
  styleUrl: './class-checks.component.scss',
})
export class ClassChecksComponent {
  private readonly language = inject(LanguageService);

  readonly termId = input.required<number>();
  readonly checks = input.required<ClassCheck[]>();
  /** Partner requests in the new term, for the school to answer. */
  readonly requests = input(0);
  /** In a class of the term that ends since after being enrolled in this one, and not in it here. */
  readonly later = input<AddedLater[]>([]);
  /** The new term's name. */
  readonly term = input('');

  protected readonly countKey = countKey;
  protected readonly places = placesText;

  protected when(c: ClassWithCounts | ClassSummary): string {
    return weeklyTime(c, this.language.current());
  }
}
