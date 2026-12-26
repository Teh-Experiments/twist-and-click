import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, model } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { BrnSelectTrigger } from '@spartan-ng/brain/select';
import {
  HlmSelectContent,
  HlmSelectItem,
  HlmSelectMultiple,
  HlmSelectPortal,
} from '@spartan-ng/helm/select';
import { classes } from '@spartan-ng/helm/utils';
import { STRONG } from '../../ui/tone.utils';
import { SelectOption } from '../select/select.component';

/** Lists this long get scroll arrows at the top and bottom. */
const SCROLL_FROM = 9;

/**
 * The app's dropdown for several choices, a filter most of all: like
 * <app-select>, but each option turns on and off with a tick and the list
 * stays open. The button shows the chosen labels, or the placeholder when
 * none is chosen (for a filter, "all").
 *
 *   <app-multi-select aria-label="Disciplines" placeholder="All disciplines"
 *     [options]="disciplines()" [value]="chosen()" (valueChange)="filter($event)" />
 *
 * Options are the same as <app-select>'s; the value is the list of the chosen
 * ones' values, in the options' order.
 */
@Component({
  selector: 'app-multi-select',
  imports: [
    HlmSelectMultiple,
    HlmSelectPortal,
    HlmSelectContent,
    HlmSelectItem,
    BrnSelectTrigger,
    NgIcon,
    NgTemplateOutlet,
    TranslatePipe,
  ],
  host: {
    // The id belongs to the button inside, which a label points at.
    '[attr.id]': 'null',
    '[attr.aria-label]': 'null',
  },
  templateUrl: './multi-select.component.html',
  styleUrl: './multi-select.component.scss',
})
export class MultiSelectComponent<T = unknown> {
  private readonly translator = inject(TranslateService);
  private static nextId = 0;

  readonly options = input.required<readonly SelectOption<T>[]>();
  readonly value = model<T[]>([]);
  readonly id = input(`app-multi-select-${MultiSelectComponent.nextId++}`);
  readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
  /** Shown when nothing is chosen. */
  readonly placeholder = input('');

  /** The chosen options' places in the list; the list hands places around, not values. */
  protected readonly indexes = computed(() => {
    const value = this.value();
    return this.options()
      .map((o, i) => (value.some((v) => Object.is(v, o.value)) ? i : -1))
      .filter((i) => i >= 0);
  });
  protected readonly selected = computed(() => this.indexes().map((i) => this.options()[i]));
  /** The chosen labels, for the button. */
  protected readonly summary = computed(() =>
    this.indexes()
      .map((i) => this.textAt(i))
      .join(', '),
  );
  protected readonly scroll = computed(() => this.options().length >= SCROLL_FROM);

  /** The text of an option at a place, for type-to-find and the button. */
  protected readonly textAt = (i: number): string => {
    const o = this.options()[i];
    if (!o) return '';
    return o.key ? (this.translator.instant(o.key, o.params) as string) : (o.label ?? '');
  };

  constructor() {
    classes(() => 'block w-full min-w-0');
  }

  protected dotClass(o: SelectOption<T>): string {
    return STRONG[o.tone ?? 'muted'];
  }

  protected pick(indexes: number[] | null | undefined): void {
    const chosen = new Set(indexes ?? []);
    this.value.set(
      this.options()
        .filter((_, i) => chosen.has(i))
        .map((o) => o.value),
    );
  }
}
