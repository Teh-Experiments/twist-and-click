import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '../../../../core/language.service';
import { AvailableSpot } from '../../../../core/school.model';
import { formatDate, fromIsoDate } from '../../../../shared/dates.utils';
import { STAGE, UI } from '../../../../shared/ui.imports';

/** The soonest open spot the student can take, as a ticket on Home, with a link to the others. */
@Component({
  selector: 'app-spot-banner',
  imports: [UI, STAGE, RouterLink],
  host: { class: 'block' },
  templateUrl: './spot-banner.component.html',
  styleUrl: './spot-banner.component.scss',
})
export class SpotBannerComponent {
  private readonly language = inject(LanguageService);

  readonly spot = input.required<AvailableSpot>();
  /** How many open spots there are in all. */
  readonly total = input(1);
  readonly busy = input(false);
  readonly take = output<void>();

  protected readonly weekday = computed(() =>
    formatDate(this.spot().date, this.language.current(), { weekday: 'short' }).replace('.', ''),
  );
  protected readonly day = computed(() => String(fromIsoDate(this.spot().date).getDate()));
}
