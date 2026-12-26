import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAccordionImports } from '../../index';

@Component({
  imports: [HlmAccordionImports],
  template: `
    <hlm-accordion>
      <hlm-accordion-item>
        <hlm-accordion-trigger>Question</hlm-accordion-trigger>
        <hlm-accordion-content class="test-extra"><p>Answer</p></hlm-accordion-content>
      </hlm-accordion-item>
    </hlm-accordion>
  `,
})
class Host {}

describe('HlmAccordionContent', () => {
  it('wraps its content in a padded block that folds away when closed', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const content: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="accordion-content"]',
    );
    expect(content.classList).toContain('data-[state=closed]:h-0');
    expect(content.classList).toContain('test-extra');
    expect(content.querySelector('div.pb-4 p')!.textContent).toBe('Answer');
    expect(content.getAttribute('data-state')).toBe('closed');
  });
});
