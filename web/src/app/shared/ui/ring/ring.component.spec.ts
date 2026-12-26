import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RingComponent } from './ring.component';

@Component({
  imports: [RingComponent],
  template: '<app-ring [value]="value()" [max]="max()" label="Danced">18</app-ring>',
})
class Host {
  value = signal(18);
  max = signal(20);
}

describe('RingComponent', () => {
  function render() {
    TestBed.configureTestingModule({ imports: [Host] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, host: fixture.componentInstance };
  }

  it('fills the ring by the share and reads as a meter', () => {
    const { el } = render();
    const meter = el.querySelector('[role=meter]')!;
    expect(meter.getAttribute('aria-valuenow')).toBe('18');
    expect(meter.getAttribute('aria-valuemax')).toBe('20');
    expect(meter.getAttribute('aria-label')).toBe('Danced');
    const [filled, around] = el
      .querySelector('[data-testid=ring-arc]')!
      .getAttribute('stroke-dasharray')!
      .split(' ')
      .map(Number);
    expect(filled / around).toBeCloseTo(0.9);
    expect(el.textContent).toContain('18');
  });

  it('draws no arc at zero or without a total, and never more than a full ring', () => {
    const { el, host, fixture } = render();
    host.value.set(0);
    fixture.detectChanges();
    expect(el.querySelector('[data-testid=ring-arc]')).toBe(null);
    host.value.set(3);
    host.max.set(0);
    fixture.detectChanges();
    expect(el.querySelector('[data-testid=ring-arc]')).toBe(null);
    host.max.set(2);
    fixture.detectChanges();
    const [filled, around] = el
      .querySelector('[data-testid=ring-arc]')!
      .getAttribute('stroke-dasharray')!
      .split(' ')
      .map(Number);
    expect(filled).toBeCloseTo(around);
  });
});
