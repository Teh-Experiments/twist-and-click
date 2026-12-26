import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmPopoverDescription } from './hlm-popover-description.directive';

@Component({
  imports: [HlmPopoverDescription],
  template: '<div hlmPopoverDescription class="test-extra"></div>',
})
class Host {}

describe('HlmPopoverDescription', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="popover-description"]',
    );
    expect(el.getAttribute('data-slot')).toBe('popover-description');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
  });
});
