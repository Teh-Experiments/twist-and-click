import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAccordionImports } from '../../index';

@Component({
  imports: [HlmAccordionImports],
  template: `
    <hlm-accordion>
      <hlm-accordion-item>
        <hlm-accordion-trigger triggerClass="text-base">Question</hlm-accordion-trigger>
        <hlm-accordion-content>Answer</hlm-accordion-content>
      </hlm-accordion-item>
    </hlm-accordion>
  `,
})
class Host {}

describe('HlmAccordionTrigger', () => {
  it('is a heading button with a chevron, taking extra classes and toggling the item', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector(
      'h3 [data-slot="accordion-trigger"]',
    );
    expect(button.textContent).toContain('Question');
    expect(button.classList).toContain('text-base');
    expect(button.querySelector('[data-slot="accordion-trigger-icon"]')).not.toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });
});
