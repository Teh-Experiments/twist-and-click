import {
  afterRenderEffect,
  booleanAttribute,
  Component,
  ElementRef,
  inject,
  computed,
  input,
  linkedSignal,
  model,
  output,
  viewChild,
} from '@angular/core';
import { FormValueControl } from '@angular/forms/signals';
import { TranslatePipe } from '@ngx-translate/core';
import { BrnAutocomplete } from '@spartan-ng/brain/autocomplete';
import { HlmAutocompleteImports } from '@spartan-ng/helm/autocomplete';
import { plainText } from '../../lists.utils';
import { timeZones, zoneLabel } from '../../time-zones.utils';
import { focusInside } from '../focus-inside.utils';

/**
 * Picks a time zone out of the four hundred there are: a box to type part of
 * its name ("madrid", "new york") and the list of those that match. Leaving
 * it with only one match picks that one; with more, the zone stays as it was.
 *
 *   <app-time-zone-select id="tz" [formField]="form.timezone" />
 */
@Component({
  selector: 'app-time-zone-select',
  imports: [HlmAutocompleteImports, TranslatePipe],
  host: {
    class: 'block',
    // The id belongs to the box inside, which the label points at.
    '[attr.id]': 'null',
    '(focusout)': 'touch.emit()',
  },
  templateUrl: './time-zone-select.component.html',
  styleUrl: './time-zone-select.component.scss',
})
export class TimeZoneSelectComponent implements FormValueControl<string> {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly value = model('');
  readonly id = input.required<string>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly invalid = input(false);
  readonly touched = input(false);
  readonly touch = output<void>();

  private readonly box = viewChild.required(BrnAutocomplete);
  /** What the box shows: the zone picked, or what is being typed. */
  protected readonly search = linkedSignal(() => zoneLabel(this.value()));
  private readonly zones = computed(() => timeZones(this.value()));
  /** All of them until something is typed. */
  protected readonly matches = computed(() => {
    const typed = this.search();
    if (typed === zoneLabel(this.value())) return this.zones();
    return this.zones().filter((z) =>
      plainText(zoneLabel(z)).includes(plainText(zoneLabel(typed))),
    );
  });
  protected readonly label = zoneLabel;

  constructor() {
    // Enter picks the marked one: the zone it has, or the first that matches.
    afterRenderEffect(() => {
      const zones = this.matches();
      if (this.box().isExpanded())
        this.box().keyManager.setActiveItem(Math.max(zones.indexOf(this.value()), 0));
    });
  }

  /** For the form, which goes to the first field with an error. */
  focus(options?: FocusOptions): void {
    focusInside(this.host, options);
  }

  /** The whole name is marked, so that typing replaces it. */
  protected open(event: Event): void {
    if (event.target instanceof HTMLInputElement && !this.box().isExpanded()) {
      event.target.select();
      this.box().open();
    }
  }

  /** Emptying the box, which gives null, does not lose the zone. */
  protected pick(zone: string | null | undefined): void {
    if (zone) this.value.set(zone);
  }

  protected closed(): void {
    if (this.matches().length === 1) this.pick(this.matches()[0]);
    this.restore();
  }

  /** The zone it has, back in the box: Escape would leave it empty. */
  protected restore(): void {
    this.box().value.set(this.value());
    this.box().search.set(zoneLabel(this.value()));
  }
}
