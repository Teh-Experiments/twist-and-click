import { NgTemplateOutlet } from '@angular/common';
import {
  booleanAttribute,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { BrnSelectTrigger } from '@spartan-ng/brain/select';
import {
  HlmSelect,
  HlmSelectContent,
  HlmSelectItem,
  HlmSelectPortal,
} from '@spartan-ng/helm/select';
import { classes } from '@spartan-ng/helm/utils';
import { STRONG, Tone } from '../../ui/tone.utils';
import { focusInside } from '../focus-inside.utils';

/** One choice in an <app-select>. */
export interface SelectOption<T = unknown> {
  /** Any value: a number, a string, null... compared with Object.is. */
  value: T;
  /** The text shown, when it needs no translation (a name, a year). */
  label?: string;
  /** A translation key shown instead of label, with its parameters such as { n: 3 }. */
  key?: string;
  params?: Record<string, unknown>;
  /** Already written text after the label, such as a price: "Por mes · 45 €". */
  detail?: string;
  /** Already written text on a line of its own under the label, for what tells two long ones apart. */
  sub?: string;
  /** An icon drawn in a small tile before the label (an ng-icon name). */
  icon?: string;
  /** A flag before the label, with no tile (a name in flag-icons.config.ts). */
  flag?: string;
  /** The tile's colour, or, with no icon, a colour dot before the label. */
  tone?: Tone;
  /** With no icon or tone, a dot in any CSS colour, such as a discipline's (see disciplineTint). */
  tint?: string;
  disabled?: boolean;
}

/** Lists this long get scroll arrows at the top and bottom. */
const SCROLL_FROM = 9;

/**
 * The app's dropdown: a styled button that opens a list of options, with
 * an optional icon or colour dot on each one. It holds any value type.
 *
 * In a signal form:
 *   <app-select id="room" [formField]="form.room_id" [options]="rooms()" />
 *
 * As a picker outside a form (a term filter that loads on change):
 *   <app-select [options]="terms()" [value]="termId()" (valueChange)="load($event)" />
 *
 * An option gives its text as a label, or as a translation key. The id goes on the button,
 * so <label for="..."> names it; `aria-label` names it when there is no label.
 */
@Component({
  selector: 'app-select',
  imports: [
    HlmSelect,
    HlmSelectPortal,
    HlmSelectContent,
    HlmSelectItem,
    BrnSelectTrigger,
    NgIcon,
    NgTemplateOutlet,
    TranslatePipe,
  ],
  host: {
    // The id belongs to the button inside, which the label points at.
    '[attr.id]': 'null',
    '[attr.aria-label]': 'null',
    '[attr.data-variant]': 'variant()',
    '(focusout)': 'touch.emit()',
  },
  templateUrl: './select.component.html',
  styleUrl: './select.component.scss',
})
export class SelectComponent<T = unknown> implements FormValueControl<T | null> {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly translator = inject(TranslateService);
  private static nextId = 0;

  readonly options = input.required<readonly SelectOption<T>[]>();
  readonly value = model<T | null>(null);
  readonly id = input(`app-select-${SelectComponent.nextId++}`);
  readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
  /** Shown when no option is chosen. */
  readonly placeholder = input('');
  /** field: looks like the other inputs. inline: small text in a line, such as a list row. */
  readonly variant = input<'field' | 'inline'>('field');
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly invalid = input(false);
  readonly touched = input(false);
  readonly touch = output<void>();

  /** The chosen option's place in the list; the list hands places around, not values. */
  protected readonly index = computed(() => {
    const value = this.value();
    const i = this.options().findIndex((o) => Object.is(o.value, value));
    return i < 0 ? null : i;
  });
  protected readonly selected = computed(() => {
    const i = this.index();
    return i === null ? null : this.options()[i];
  });
  protected readonly scroll = computed(() => this.options().length >= SCROLL_FROM);
  protected readonly showError = computed(() => this.invalid() && this.touched());

  /** The text of an option at a place, for type-to-find. */
  protected readonly textAt = (i: number): string => {
    const o = this.options()[i];
    if (!o) return '';
    const text = o.key ? (this.translator.instant(o.key, o.params) as string) : (o.label ?? '');
    return [text, o.detail, o.sub].filter(Boolean).join(' · ');
  };

  constructor() {
    classes(() =>
      this.variant() === 'inline' ? 'inline-block max-w-full' : 'block w-full min-w-0',
    );
  }

  /** For the form, which goes to the first field with an error. */
  focus(options?: FocusOptions): void {
    focusInside(this.host, options);
  }

  /** The button, which grows for an option of two lines. */
  protected readonly triggerClass = computed(() => {
    if (this.variant() === 'inline') return 'select-inline';
    return this.selected()?.sub ? 'select-trigger h-auto! min-h-11 py-1.5' : 'select-trigger';
  });

  /** The icon tile: the option's colour, or a plain one; smaller on the button. */
  protected tileClass(o: SelectOption<T>, small: boolean): string {
    return `${o.tone ? STRONG[o.tone] : 'bg-muted text-foreground'} ${small ? 'size-6' : 'size-8'}`;
  }

  protected dotClass(o: SelectOption<T>): string {
    return STRONG[o.tone ?? 'muted'];
  }

  protected pick(i: number | null | undefined): void {
    if (i === null || i === undefined) return;
    const option = this.options()[i];
    if (option) this.value.set(option.value);
  }
}
