import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvailableSpot } from '../../../../core/school.model';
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
  readonly spot = input.required<AvailableSpot>();
  /** How many open spots there are in all. */
  readonly total = input(1);
  readonly busy = input(false);
  readonly take = output<void>();
}
