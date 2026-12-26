import { Component, signal } from '@angular/core';
import { renderHost, textOf } from '../../../../testing/providers';
import { NumberTileComponent } from './number-tile.component';

@Component({
  imports: [NumberTileComponent],
  template: `<app-number-tile
    [value]="value()"
    [of]="of()"
    label="Recoveries"
    icon="iconoirClock"
    tone="sky"
    [size]="size()"
  >
    @if (note()) {
      In time: 2
    }
  </app-number-tile>`,
})
class NumberTileHost {
  value = signal<number | null>(3);
  of = signal<number | null>(8);
  size = signal<'sm' | 'md' | 'lg'>('sm');
  note = signal(false);
}

describe('NumberTileComponent', () => {
  it('shows the number, the part after it and what it counts', () => {
    const { el, host, fixture } = renderHost(NumberTileHost);
    const tile = el.querySelector('app-number-tile')!;
    expect(tile.className).toContain('bg-sky');
    expect(textOf(el)).toContain('3');
    expect(textOf(el)).toContain('/8');
    expect(textOf(el)).toContain('Recoveries');
    host.value.set(null);
    host.of.set(null);
    fixture.detectChanges();
    expect(textOf(el)).toContain('–');
    expect(textOf(el)).not.toContain('/');
  });

  it('comes larger, with a line under the figure', () => {
    const { el, host, fixture } = renderHost(NumberTileHost);
    const number = el.querySelector('.display-num')!;
    expect(number.className).toContain('text-[1.75rem]');
    host.size.set('lg');
    host.note.set(true);
    fixture.detectChanges();
    expect(number.className).toContain('text-[2.2rem]');
    expect(textOf(el)).toContain('In time: 2');
  });
});
