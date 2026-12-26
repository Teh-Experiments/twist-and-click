import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Recap } from '../../../../core/models/recap.model';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { RecapCardComponent } from '../../../../shared/recaps/recap-card/recap-card.component';
import { UI } from '../../../../shared/ui.imports';

const WEEK = 7 * 24 * 3600_000;
const MOST = 2;

/** On Home, the recaps added in the last 7 days (at most two) and a link to all. Draws nothing without any. */
@Component({
  selector: 'app-new-recaps',
  imports: [UI, RouterLink, RecapCardComponent],
  host: { class: 'block' },
  templateUrl: './new-recaps.component.html',
  styleUrl: './new-recaps.component.scss',
})
export class NewRecapsComponent {
  private readonly now = inject(SchoolClockService).now;

  readonly recaps = input.required<Recap[]>();
  protected readonly items = computed(() =>
    this.recaps()
      .filter((r) => r.published_at && Date.parse(r.published_at) > this.now() - WEEK)
      .slice(0, MOST),
  );
}
