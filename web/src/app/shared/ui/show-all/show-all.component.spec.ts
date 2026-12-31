import { Component, signal } from '@angular/core';
import { clickButton, renderHost } from '../../../../testing/providers';
import { ShowAllComponent } from './show-all.component';

@Component({
  imports: [ShowAllComponent],
  template: '<app-show-all [total]="12" [(open)]="open" />',
})
class Host {
  readonly open = signal(false);
}

describe('ShowAllComponent', () => {
  it('opens the list and folds it again, saying which to screen readers', () => {
    const { el, host, fixture } = renderHost(Host);
    const expanded = () => el.querySelector('button')!.getAttribute('aria-expanded');
    expect(expanded()).toBe('false');
    clickButton(el, 'common.showAll');
    fixture.detectChanges();
    expect([host.open(), expanded()]).toEqual([true, 'true']);
    clickButton(el, 'common.showFewer');
    expect(host.open()).toBe(false);
  });
});
