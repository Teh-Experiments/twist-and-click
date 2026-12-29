import { Component, computed, inject, input } from '@angular/core';
import { FieldTree } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmFieldDescription } from '@spartan-ng/helm/field';
import { LanguageService } from '../../../core/language.service';
import { countKey } from '../../labels.utils';
import { letterCount } from '../letters.utils';

/** The part of the limit from which the count shows. */
const NEAR = 0.8;

/**
 * How much of a long text's limit is used, under its box: nothing until it
 * gets near, then "1,900 / 2,000", and how many letters to take out once it
 * is over. The limit itself is longText() in the form's rules.
 */
@Component({
  selector: 'app-letter-count',
  // No box of its own, so that it adds no gap to the field while there is nothing to say.
  host: { class: 'contents' },
  imports: [HlmFieldDescription, TranslatePipe],
  templateUrl: './letter-count.component.html',
  styleUrl: './letter-count.component.scss',
})
export class LetterCountComponent {
  private readonly language = inject(LanguageService);

  readonly field = input.required<FieldTree<string>>();
  readonly max = input.required<number>();

  protected readonly countKey = countKey;
  private readonly letters = computed(() => letterCount(this.field()().value()));
  protected readonly over = computed(() => Math.max(0, this.letters() - this.max()));
  protected readonly near = computed(() => this.letters() >= this.max() * NEAR);
  protected readonly figures = computed(() => {
    const figure = new Intl.NumberFormat(this.language.current());
    return `${figure.format(this.letters())} / ${figure.format(this.max())}`;
  });
}
