import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTooltip } from './hlm-tooltip.directive';

@Component({
  imports: [HlmTooltip],
  template: `<button hlmTooltip="Saved yesterday" position="bottom" [showDelay]="0">Saved</button>`,
})
class Host {}

describe('HlmTooltip', () => {
  it('shows its text in a dark bubble while the element is hovered', async () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    button.dispatchEvent(Object.assign(new Event('pointerenter'), { pointerType: 'mouse' }));
    vi.runAllTimers();
    fixture.detectChanges();
    vi.useRealTimers();
    await fixture.whenStable();
    const bubble = [...document.querySelectorAll<HTMLElement>('.cdk-overlay-container *')].find(
      (e) => e.classList.contains('bg-foreground') && e.textContent!.includes('Saved yesterday'),
    );
    expect(bubble).toBeDefined();
    expect(bubble!.classList).toContain('text-background');
  });
});
