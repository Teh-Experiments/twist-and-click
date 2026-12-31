import { Component, booleanAttribute, computed, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { isGone } from '../../is-gone.utils';
import { LoadFailedComponent } from '../load-failed/load-failed.component';
import { PageHeaderComponent } from '../page-header/page-header.component';

/**
 * A page about one thing (an event, a class, a student) that could not be
 * shown, with the way back to the list. When the thing was deleted or is not
 * theirs, it says so; else it offers to try again.
 */
@Component({
  selector: 'app-page-failed',
  imports: [PageHeaderComponent, LoadFailedComponent, TranslatePipe],
  host: { class: 'block' },
  templateUrl: './page-failed.component.html',
  styleUrl: './page-failed.component.scss',
})
export class PageFailedComponent {
  /** The list the page belongs to, and its name (a translation key). */
  readonly back = input.required<string>();
  readonly list = input.required<string>();
  /** Why it could not be loaded. */
  readonly error = input<unknown>();
  /** The page looked for it in a list, and it is not there. */
  readonly missing = input(false, { transform: booleanAttribute });
  /** Translation keys of what to say when it is gone. */
  readonly goneTitle = input('common.notFound');
  readonly goneHelp = input('common.notFoundHelp');
  readonly retry = output();

  protected readonly gone = computed(() => this.missing() || isGone(this.error()));
}
