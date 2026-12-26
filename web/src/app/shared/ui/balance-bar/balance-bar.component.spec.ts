import { Component, signal } from '@angular/core';
import { BalanceBarComponent } from './balance-bar.component';
import { renderHost } from '../../../../testing/providers';

@Component({
  imports: [BalanceBarComponent],
  template: '<app-balance-bar [leaders]="l()" [followers]="f()" [both]="b()" />',
})
class BalanceHost {
  l = signal(2);
  f = signal(1);
  b = signal(1);
}

describe('BalanceBarComponent', () => {
  it('splits the bar by role', () => {
    const { el } = renderHost(BalanceHost);
    const widths = [...el.querySelectorAll<HTMLElement>('[style*="width"]')].map(
      (e) => e.style.width,
    );
    expect(widths).toEqual(['50%', '25%', '25%']);
  });

  it('is empty when nobody is enrolled', () => {
    const { el, host, fixture } = renderHost(BalanceHost);
    host.l.set(0);
    host.f.set(0);
    host.b.set(0);
    fixture.detectChanges();
    const widths = [...el.querySelectorAll<HTMLElement>('[style*="width"]')].map(
      (e) => e.style.width,
    );
    expect(widths.every((w) => w === '0%')).toBe(true);
  });
});
