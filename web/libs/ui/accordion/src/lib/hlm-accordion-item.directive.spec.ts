import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAccordionImports } from '../index';

@Component({
  imports: [HlmAccordionImports],
  template: `
    <hlm-accordion>
      <hlm-accordion-item class="test-extra">
        <hlm-accordion-trigger>Question</hlm-accordion-trigger>
        <hlm-accordion-content>Answer</hlm-accordion-content>
      </hlm-accordion-item>
    </hlm-accordion>
  `,
})
class Host {}

describe('HlmAccordionItem', () => {
  it('is a bordered column that opens when its trigger is clicked', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const item: HTMLElement = fixture.nativeElement.querySelector('[data-slot="accordion-item"]');
    expect(item.classList).toContain('not-last:border-b');
    expect(item.classList).toContain('test-extra');
    expect(item.getAttribute('data-state')).toBe('closed');
    item.querySelector('button')!.click();
    fixture.detectChanges();
    expect(item.getAttribute('data-state')).toBe('open');
  });
});
