import { Component, signal } from '@angular/core';
import { renderHost, textOf } from '../../../../testing/providers';
import { PasswordRulesComponent } from './password-rules.component';

@Component({
  imports: [PasswordRulesComponent],
  template: '<app-password-rules id="rules" [value]="v()" [showErrors]="e()" />',
})
class RulesHost {
  v = signal<string | null>(null);
  e = signal(false);
}

describe('PasswordRulesComponent', () => {
  const state = (el: HTMLElement) =>
    [...el.querySelectorAll('li')].map(
      (li) => [li.getAttribute('data-met'), li.className] as const,
    );

  it('ticks each rule as the password follows it, and marks the rest after a submit', () => {
    const { el, host, fixture } = renderHost(RulesHost);
    expect(el.querySelector('ul')!.id).toBe('rules');
    expect(state(el).every(([met, cls]) => met === 'false' && cls.includes('text-muted'))).toBe(
      true,
    );
    host.v.set('abcdefgh');
    host.e.set(true);
    fixture.detectChanges();
    const [length, lower, upper] = state(el);
    expect(length[1]).toContain('text-success');
    expect(lower[1]).toContain('text-success');
    expect(upper[1]).toContain('text-destructive');
    expect(textOf(el)).toContain('auth.passwordRuleMissing');
    host.v.set('Abcdefg1!');
    fixture.detectChanges();
    expect(state(el).every(([met]) => met === 'true')).toBe(true);
    expect(textOf(el)).not.toContain('auth.passwordRuleMissing');
  });
});
