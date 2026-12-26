import { Component, booleanAttribute, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/** A student's partner in one class date in a line: "with Ana", or that Ana isn't coming (or didn't, or is on a pause). */
@Component({
  selector: 'app-partner-line',
  imports: [TranslatePipe],
  host: {
    class: 'block truncate',
    '[class.text-muted-foreground]': '!away()',
    '[class.text-peach-ink]': 'away()',
    '[class.font-semibold]': 'away()',
  },
  templateUrl: './partner-line.component.html',
  styleUrl: './partner-line.component.scss',
})
export class PartnerLineComponent {
  readonly name = input.required<string>();
  /** Null when it is not known (a student is not told once the class has started). */
  readonly coming = input.required<boolean | null>();
  /** The class has been held. */
  readonly held = input(false, { transform: booleanAttribute });

  /** The partner is on a pause that day, so nobody waits for them. */
  readonly paused = input(false, { transform: booleanAttribute });

  protected readonly away = computed(() => this.coming() === false);
  protected readonly key = computed(() => {
    if (!this.away()) return 'partners.with';
    if (this.paused()) return 'partners.paused';
    return this.held() ? 'partners.didNotCome' : 'partners.notComing';
  });
}
