import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAccordionImports } from '../index';

@Component({
  imports: [HlmAccordionImports],
  template: `
    <hlm-accordion>
      <hlm-accordion-item>
        <hlm-accordion-trigger>Question</hlm-accordion-trigger>
        <hlm-accordion-content>
          <ng-template hlmAccordionContentLazy><p class="lazy">Answer</p></ng-template>
        </hlm-accordion-content>
      </hlm-accordion-item>
    </hlm-accordion>
  `,
})
class Host {}

describe('HlmAccordionContentLazy', () => {
  it('renders its content only once the item opens', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.lazy')).toBeNull();
    el.querySelector('button')!.click();
    fixture.detectChanges();
    expect(el.querySelector('.lazy')!.textContent).toBe('Answer');
  });
});
