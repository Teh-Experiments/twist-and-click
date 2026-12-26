import { Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PASSWORD_RULES } from '../../password.utils';

/**
 * The password rules as a checklist under a new password field: each rule
 * turns green once the typed value follows it. After a submit attempt
 * (`showErrors`), the rules still missing turn red.
 */
@Component({
  selector: 'app-password-rules',
  imports: [NgIcon, TranslatePipe],
  templateUrl: './password-rules.component.html',
  styleUrl: './password-rules.component.scss',
})
export class PasswordRulesComponent {
  readonly value = input<string | null>('');
  readonly showErrors = input(false);
  /** Lets the field point at this list with aria-describedby. */
  readonly id = input<string>();

  protected readonly rules = computed(() => {
    const value = this.value() ?? '';
    return PASSWORD_RULES.map((rule) => ({ key: rule.key, met: rule.test(value) }));
  });
}
