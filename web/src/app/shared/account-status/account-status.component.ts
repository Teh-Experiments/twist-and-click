import { Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { StatusBadgeComponent } from '../ui/status-badge/status-badge.component';
import { ACCOUNT_STATES, Account, accountState } from './account-status.utils';

/**
 * Whether a student, teacher or manager is inactive, not invited yet, has an
 * invitation pending or, given `classes`, is in none. What is written inside
 * shows when there is nothing of that to say.
 */
@Component({
  selector: 'app-account-status',
  imports: [TranslatePipe, StatusBadgeComponent],
  host: { class: 'contents' },
  templateUrl: './account-status.component.html',
  styleUrl: './account-status.component.scss',
})
export class AccountStatusComponent {
  readonly account = input.required<Account>();
  /** How many classes they are in; null where it does not matter. */
  readonly classes = input<number | null>(null);

  protected readonly state = computed(() => {
    const state = accountState(this.account(), this.classes());
    return state && ACCOUNT_STATES[state];
  });
}
