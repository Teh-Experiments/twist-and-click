import { Component } from '@angular/core';
import { clickButton, renderHost, settle } from '../../../testing/providers';
import { RoleChipComponent } from './role-chip.component';

@Component({
  imports: [RoleChipComponent],
  template: `<app-role-chip role="follower" look="h-7 px-3" />`,
})
class Host {}

describe('RoleChipComponent', () => {
  it('says what the role means when tapped', async () => {
    const { fixture, el } = renderHost(Host);
    const chip = clickButton(el, 'roles.is');
    expect(chip.classList).toContain('h-7');
    await settle(fixture);
    expect(document.querySelector('[data-testid="role-help"]')?.textContent).toContain(
      'roles.help.follower',
    );
  });
});
