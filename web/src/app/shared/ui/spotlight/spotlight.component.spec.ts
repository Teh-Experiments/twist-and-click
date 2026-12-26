import { Component } from '@angular/core';
import { renderHost } from '../../../../testing/providers';
import { SpotlightComponent } from './spotlight.component';

@Component({
  imports: [SpotlightComponent],
  template: '<app-spotlight [size]="90"><span>23</span></app-spotlight>',
})
class SpotlightHost {}

describe('SpotlightComponent', () => {
  it('draws a disc of the given size around its content', () => {
    const { el } = renderHost(SpotlightHost);
    const disc = el.querySelector<HTMLElement>('app-spotlight')!;
    expect(disc.style.width).toBe('90px');
    expect(disc.style.height).toBe('90px');
    expect(disc.textContent).toContain('23');
  });
});
