import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmPopoverTitle } from './hlm-popover-title.directive';

@Component({
  imports: [HlmPopoverTitle],
  template: '<div hlmPopoverTitle class="test-extra"></div>',
})
class Host {}

describe('HlmPopoverTitle', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="popover-title"]');
    expect(el.getAttribute('data-slot')).toBe('popover-title');
    expect(el.classList).toContain('font-medium');
    expect(el.classList).toContain('test-extra');
  });
});
