import { Component, computed, input } from '@angular/core';

/** A progress bar for "x of y", such as students coming of those enrolled. */
@Component({
  selector: 'app-meter',
  host: { class: 'block' },
  templateUrl: './meter.component.html',
  styleUrl: './meter.component.scss',
})
export class MeterComponent {
  readonly value = input.required<number>();
  readonly max = input.required<number>();
  readonly label = input<string>();
  readonly tone = input<'default' | 'warning'>('default');
  /** A discipline's colour (disciplineTint): the bar takes that colour (the element needs the tint class). */
  readonly tint = input<string | null>(null);

  protected readonly percent = computed(() =>
    this.max() ? Math.min(100, (this.value() / this.max()) * 100) : 0,
  );
}
