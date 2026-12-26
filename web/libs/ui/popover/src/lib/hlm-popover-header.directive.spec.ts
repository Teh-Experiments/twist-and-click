import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmPopoverHeader } from './hlm-popover-header.directive';

@Component({
  imports: [HlmPopoverHeader],
  template: '<div hlmPopoverHeader class="test-extra"></div>',
})
class Host {}

describe('HlmPopoverHeader', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="popover-header"]');
    expect(el.getAttribute('data-slot')).toBe('popover-header');
    expect(el.classList).toContain('flex');
    expect(el.classList).toContain('test-extra');
  });
});
