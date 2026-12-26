import { Component, computed, input } from '@angular/core';

/**
 * A ring that fills as a count nears its total, such as classes danced of
 * those held, with whatever is projected into it at its centre. The arc takes
 * the stage's glow.
 */
@Component({
  selector: 'app-ring',
  host: { class: 'relative inline-flex shrink-0 items-center justify-center' },
  templateUrl: './ring.component.html',
  styleUrl: './ring.component.scss',
})
export class RingComponent {
  readonly value = input.required<number>();
  readonly max = input.required<number>();
  readonly label = input<string>();

  /** In px. */
  protected readonly size = 120;
  protected readonly stroke = 11;
  protected readonly radius = (this.size - this.stroke) / 2;
  protected readonly around = 2 * Math.PI * this.radius;
  protected readonly filled = computed(() =>
    this.max() > 0 ? Math.min(1, Math.max(0, this.value() / this.max())) * this.around : 0,
  );
}
