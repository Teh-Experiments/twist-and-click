import { Component, computed, input, model } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { pageCount, pageWindow } from './pagination.utils';

/**
 * A pager under a long list: which rows are shown ("26–50 of 132") and, when
 * there is more than one page, buttons for the previous and next pages and
 * for the first, last and nearby ones. On phones only the arrows and
 * "Page 2 of 6" fit. `page` counts from 1.
 *
 *   <app-pagination [total]="rows().length" [pageSize]="25" [(page)]="page" />
 */
@Component({
  selector: 'app-pagination',
  imports: [HlmButton, NgIcon, TranslatePipe],
  host: { class: 'flex flex-wrap items-center justify-between gap-3' },
  templateUrl: './pagination.component.html',
  styleUrl: './pagination.component.scss',
})
export class PaginationComponent {
  readonly total = input.required<number>();
  readonly pageSize = input.required<number>();
  readonly page = model(1);

  protected readonly count = computed(() => pageCount(this.total(), this.pageSize()));
  /** The page shown, kept inside the list when it shrinks. */
  protected readonly current = computed(() => Math.min(Math.max(1, this.page()), this.count()));
  protected readonly pages = computed(() => pageWindow(this.current(), this.count()));
  protected readonly from = computed(() =>
    this.total() ? (this.current() - 1) * this.pageSize() + 1 : 0,
  );
  protected readonly to = computed(() => Math.min(this.total(), this.current() * this.pageSize()));

  protected go(page: number): void {
    this.page.set(Math.min(Math.max(1, page), this.count()));
  }
}
