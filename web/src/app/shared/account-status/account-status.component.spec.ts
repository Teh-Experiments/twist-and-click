import { Component, signal } from '@angular/core';
import { renderHost, textOf } from '../../../testing/providers';
import { AccountStatusComponent } from './account-status.component';
import { Account } from './account-status.utils';

@Component({
  imports: [AccountStatusComponent],
  template: `<app-account-status [account]="account()" [classes]="classes()"
    >All well</app-account-status
  >`,
})
class Host {
  account = signal<Account>({ active: true, never_invited: false, invitation_pending: false });
  classes = signal<number | null>(null);
}

describe('AccountStatusComponent', () => {
  it('says what is wrong with an account, or what is written inside', () => {
    const { el, host, fixture } = renderHost(Host);
    expect(textOf(el).trim()).toBe('All well');
    host.classes.set(0);
    fixture.detectChanges();
    expect(textOf(el).trim()).toBe('students.filters.noClasses');
    host.account.update((a) => ({ ...a, never_invited: true }));
    fixture.detectChanges();
    expect(textOf(el).trim()).toBe('students.neverInvited');
  });
});
