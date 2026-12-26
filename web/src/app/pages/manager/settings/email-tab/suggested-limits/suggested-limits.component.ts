import { Component, computed, input, output } from '@angular/core';
import { UI } from '../../../../../shared/ui.imports';
import { MAIL_PROVIDERS, SuggestedLimit } from './mail-providers.config';

/**
 * Settings > Email: for the providers the app knows, by the server typed
 * above, the limit to set for each kind of account, one button each. Shows
 * nothing for any other server.
 */
@Component({
  selector: 'app-suggested-limits',
  imports: [UI],
  templateUrl: './suggested-limits.component.html',
  styleUrl: './suggested-limits.component.scss',
})
export class SuggestedLimitsComponent {
  /** The outgoing server as typed. */
  readonly server = input.required<string>();
  readonly chosen = output<SuggestedLimit>();

  protected readonly limits = computed(() => {
    const server = this.server().trim().toLowerCase();
    return MAIL_PROVIDERS.find((p) => p.server.test(server))?.limits ?? [];
  });
}
