import { Component, computed, inject, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { PreviousPageService } from '../../../core/previous-page.service';
import { IconCircleComponent } from '../icon-circle/icon-circle.component';
import { Tone } from '../tone.utils';

/**
 * Title of a screen in the display font, an optional icon in a coloured circle
 * before it, an optional line under it, and its main actions on the right.
 */
@Component({
  selector: 'app-page-header',
  imports: [NgIcon, RouterLink, TranslatePipe, IconCircleComponent],
  host: { class: 'mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3' },
  templateUrl: './page-header.component.html',
  styleUrl: './page-header.component.scss',
})
export class PageHeaderComponent {
  private readonly previous = inject(PreviousPageService);

  readonly title = input.required<string>();
  readonly subtitle = input<string | null>();
  readonly back = input<string | null>();
  /** Query parameters for the back link, such as the term being looked at. */
  readonly backQuery = input<Record<string, string | number> | null>(null);
  /** Without any given, the page goes back to how it was left, if they come from it. */
  protected readonly query = computed(
    () => this.backQuery() ?? this.previous.queryFor(this.back() ?? ''),
  );
  readonly backLabel = input('common.back');
  readonly icon = input<string | null>(null);
  readonly tone = input<Tone>('brand');
}
