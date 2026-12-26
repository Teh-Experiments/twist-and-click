import { Component } from '@angular/core';
import { renderHost } from '../../../../testing/providers';
import { StageComponent } from './stage.component';

@Component({
  imports: [StageComponent],
  template: '<app-stage><h1>Hello</h1></app-stage>',
})
class StageHost {}

describe('StageComponent', () => {
  it('frames the content on the dark stage', () => {
    const { el } = renderHost(StageHost);
    expect(el.querySelector('app-stage')!.className).toContain('bg-stage');
    expect(el.querySelector('app-stage h1')!.textContent).toBe('Hello');
  });
});
