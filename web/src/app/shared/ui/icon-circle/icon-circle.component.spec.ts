import { Component, signal } from '@angular/core';
import { IconCircleComponent } from './icon-circle.component';
import { Tone } from '../tone.utils';
import { renderHost } from '../../../../testing/providers';

@Component({
  imports: [IconCircleComponent],
  template: '<app-icon-circle icon="iconoirFlash" [tone]="tone()" [size]="size()" />',
})
class IconCircleHost {
  tone = signal<Tone>('mint');
  size = signal<'sm' | 'md' | 'lg'>('sm');
}

describe('IconCircleComponent', () => {
  it('draws the icon on the tone and size asked for, hidden from screen readers', () => {
    const { el, host, fixture } = renderHost(IconCircleHost);
    const circle = el.querySelector('app-icon-circle')!;
    expect(circle.getAttribute('aria-hidden')).toBe('true');
    expect(circle.className).toContain('bg-mint-strong');
    expect(circle.className).toContain('size-8');
    host.tone.set('brand');
    host.size.set('lg');
    fixture.detectChanges();
    expect(circle.className).toContain('bg-primary');
    expect(circle.className).toContain('size-14');
  });
});
