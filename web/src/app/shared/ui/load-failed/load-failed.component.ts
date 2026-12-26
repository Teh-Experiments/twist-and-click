import { HttpErrorResponse } from '@angular/common/http';
import { Component, booleanAttribute, computed, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { EmptyStateComponent } from '../empty-state/empty-state.component';

/** In place of what could not be loaded, so it is not taken for an empty list. */
@Component({
  selector: 'app-load-failed',
  imports: [EmptyStateComponent, HlmButton, TranslatePipe],
  host: { role: 'alert', class: 'block' },
  templateUrl: './load-failed.component.html',
  styleUrl: './load-failed.component.scss',
})
export class LoadFailedComponent {
  /** What it is, already translated, when "this" is not clear enough. */
  readonly title = input<string>();
  /** One line, for a part of a card or a form. */
  readonly inline = input(false, { transform: booleanAttribute });
  /** Why, when the page knows: what was deleted is not a matter of trying again. */
  readonly error = input<unknown>();
  readonly retry = output();

  protected readonly gone = computed(() => {
    const err = this.error();
    return err instanceof HttpErrorResponse && err.status === 404;
  });
}
