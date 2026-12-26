import { Component, signal } from '@angular/core';
import { MeterComponent } from './meter.component';
import { renderHost } from '../../../../testing/providers';

@Component({
  imports: [MeterComponent],
  template: '<app-meter [value]="v()" [max]="m()" label="Coming" tone="warning" />',
})
class MeterHost {
  v = signal(3);
  m = signal(4);
}

describe('MeterComponent', () => {
  const width = (el: HTMLElement) => el.querySelector<HTMLElement>('[style*="width"]')!.style.width;

  it('fills up to the value, never past the end', () => {
    const { el, host, fixture } = renderHost(MeterHost);
    expect(width(el)).toBe('75%');
    host.v.set(9);
    fixture.detectChanges();
    expect(width(el)).toBe('100%');
    host.m.set(0);
    fixture.detectChanges();
    expect(width(el)).toBe('0%');
  });
});

@Component({
  imports: [MeterComponent],
  template: '<app-meter [value]="1" [max]="2" [tint]="tint()" />',
})
class HueMeterHost {
  tint = signal<string | null>('#123456');
}

describe('MeterComponent with a discipline tint', () => {
  it('takes the discipline colour, or the brand colour without one', () => {
    const { el, host, fixture } = renderHost(HueMeterHost);
    const track = el.querySelector<HTMLElement>('[role="meter"]')!;
    expect(track.classList).toContain('tint');
    expect(track.style.getPropertyValue('--tint')).toBe('#123456');
    expect(track.firstElementChild!.className).toContain('bg-(--tint-fill)');
    host.tint.set(null);
    fixture.detectChanges();
    expect(track.classList).not.toContain('tint');
    expect(track.firstElementChild!.className).toContain('bg-primary');
  });
});
