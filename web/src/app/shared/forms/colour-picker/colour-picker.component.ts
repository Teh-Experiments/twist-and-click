import { booleanAttribute, Component, computed, input, model, output } from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmInput } from '@spartan-ng/helm/input';
import { COLOUR_PALETTE } from './colour-palette.config';

const HEX = /^#?([0-9a-f]{6})$/i;

/**
 * Picks a colour for a dance discipline: automatic (null: the app picks one),
 * one of the ready-made colours, or any other through the browser's colour
 * picker or by typing its code (#rrggbb). A sample shows how pages will tint
 * with it.
 *
 *   <app-colour-picker [formField]="form.colour" [auto]="autoColour(id)" />
 */
@Component({
  selector: 'app-colour-picker',
  imports: [NgIcon, TranslatePipe, HlmInput],
  host: { class: 'flex flex-col gap-3', '(focusout)': 'touch.emit()' },
  templateUrl: './colour-picker.component.html',
  styleUrl: './colour-picker.component.scss',
})
export class ColourPickerComponent implements FormValueControl<string | null> {
  private static nextId = 0;

  /** #rrggbb in lower case, or null for automatic. */
  readonly value = model<string | null>(null);
  /** The automatic colour, when known (a discipline being edited), shown on its button. */
  readonly auto = input<string | null>(null);
  /** Names the group of colours, for screen readers. */
  readonly ariaLabel = input<string | null>(null, { alias: 'aria-label' });
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly touched = input(false);
  readonly touch = output<void>();

  protected readonly palette = COLOUR_PALETTE;
  protected readonly codeId = `colour-code-${ColourPickerComponent.nextId++}`;

  /** The ready-made colour chosen, if any. */
  private readonly named = computed(() => this.palette.find((c) => c.value === this.value()));
  /** A colour of the school's own, not one of the ready-made ones. */
  protected readonly custom = computed(() => this.value() !== null && !this.named());
  /** What the sample is tinted with: the choice, or the automatic colour. */
  protected readonly shown = computed(() => this.value() ?? this.auto() ?? COLOUR_PALETTE[9].value);
  /** The words under the colours: which one it is. */
  protected readonly nameKey = computed(() =>
    this.value() === null
      ? 'colours.autoHelp'
      : this.named()
        ? `colours.${this.named()!.name}`
        : 'colours.customName',
  );

  protected pick(colour: string | null): void {
    if (this.disabled()) return;
    this.value.set(colour === null ? null : colour.toLowerCase());
  }

  /** A code typed in the box; taken once it is a whole #rrggbb, an empty box is automatic. */
  protected typed(text: string): void {
    const t = text.trim();
    if (!t) return this.pick(null);
    const m = HEX.exec(t);
    if (m) this.pick(`#${m[1]}`);
  }
}
