import { Component, computed, input } from '@angular/core';
import { HlmSkeleton } from '@spartan-ng/helm/skeleton';

/** Placeholder shapes while a list loads, so a slow connection doesn't look like "nothing". */
@Component({
  selector: 'app-list-skeleton',
  imports: [HlmSkeleton],
  host: { class: 'flex flex-col gap-3', 'aria-busy': 'true' },
  templateUrl: './list-skeleton.component.html',
  styleUrl: './list-skeleton.component.scss',
})
export class ListSkeletonComponent {
  readonly count = input(3);
  protected readonly rows = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}
