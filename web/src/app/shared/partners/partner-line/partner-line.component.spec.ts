import { Component } from '@angular/core';
import { renderHost, textOf } from '../../../../testing/providers';
import { PartnerLineComponent } from './partner-line.component';

@Component({
  imports: [PartnerLineComponent],
  template: `
    <app-partner-line name="Ana" [coming]="true" />
    <app-partner-line name="Ana" [coming]="null" />
    <app-partner-line name="Ana" [coming]="false" />
    <app-partner-line name="Ana" [coming]="false" held />
    <app-partner-line name="Ana" [coming]="false" held paused />
  `,
})
class Host {}

describe('PartnerLineComponent', () => {
  it('names the partner, and stands out when they are not coming', () => {
    const { el } = renderHost(Host);
    const lines = [...el.querySelectorAll<HTMLElement>('app-partner-line')];
    expect(lines.map((l) => textOf(l).trim())).toEqual([
      'partners.with',
      'partners.with',
      'partners.notComing',
      'partners.didNotCome',
      'partners.paused',
    ]);
    expect(lines.map((l) => l.classList.contains('text-peach-ink'))).toEqual([
      false,
      false,
      true,
      true,
      true,
    ]);
  });
});
