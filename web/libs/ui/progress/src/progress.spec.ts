import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmProgress, HlmProgressImports } from './index';

@Component({
  imports: [HlmProgress],
  template: ` <hlm-progress class="mine"></hlm-progress> `,
})
class Parts {}

@Component({
  imports: [HlmProgressImports],
  template: `<hlm-progress [value]="value()">
    <hlm-progress-indicator class="test-extra" />
  </hlm-progress>`,
})
class Host {
  readonly value = signal<number | null>(40);
}

describe('HlmProgress', () => {
  it('keeps the classes given to each part', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual(['progress']);
  });

  it('HlmProgressIndicator is the filled part of the bar, animated while the value is unknown', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="progress-indicator"]');
    expect(el.classList).toContain('bg-primary');
    expect(el.classList).toContain('test-extra');
    expect(el.classList).not.toContain('animate-indeterminate');
    fixture.componentInstance.value.set(null);
    fixture.detectChanges();
    expect(el.classList).toContain('animate-indeterminate');
  });
});
