import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAccordion, HlmAccordionImports } from './index';

@Component({
  imports: [HlmAccordion],
  template: ` <div hlmAccordion class="mine"></div> `,
})
class Parts {}

@Component({
  imports: [HlmAccordionImports],
  template: `
    <hlm-accordion>
      <hlm-accordion-item class="test-extra">
        <hlm-accordion-trigger triggerClass="text-base">Question</hlm-accordion-trigger>
        <hlm-accordion-content class="test-extra">
          <p>Answer</p>
          <ng-template hlmAccordionContentLazy><p class="lazy">More</p></ng-template>
        </hlm-accordion-content>
      </hlm-accordion-item>
    </hlm-accordion>
  `,
})
class Host {}

describe('HlmAccordion', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual(['accordion']);
    // None is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([]);
  });

  it('HlmAccordionContentLazy renders its content only once the item opens', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.lazy')).toBeNull();
    el.querySelector('button')!.click();
    fixture.detectChanges();
    expect(el.querySelector('.lazy')!.textContent).toBe('More');
  });

  it('HlmAccordionContent wraps its content in a padded block that folds away when closed', () => {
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

  it('HlmAccordionItem is a bordered column that opens when its trigger is clicked', () => {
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

  it('HlmAccordionTrigger is a heading button with a chevron, taking extra classes and toggling the item', () => {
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
