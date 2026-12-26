import { Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * Leaders against followers as one bar split in two, with the counts beside it.
 * Students who dance both roles show as a neutral middle part.
 */
@Component({
  selector: 'app-balance-bar',
  imports: [TranslatePipe],
  host: { class: 'block' },
  templateUrl: './balance-bar.component.html',
  styleUrl: './balance-bar.component.scss',
})
export class BalanceBarComponent {
  readonly leaders = input.required<number>();
  readonly followers = input.required<number>();
  readonly both = input(0);

  protected readonly share = computed(() => {
    const total = this.leaders() + this.followers() + this.both();
    if (!total) return { leaders: 0, both: 0, followers: 0 };
    return {
      leaders: (this.leaders() / total) * 100,
      both: (this.both() / total) * 100,
      followers: (this.followers() / total) * 100,
    };
  });
}
