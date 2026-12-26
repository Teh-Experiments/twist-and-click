import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmPopover } from './hlm-popover.directive';

@Component({
  imports: [HlmPopover],
  template: '<div hlmPopover class="test-extra"></div>',
})
class Host {}

describe('HlmPopover', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="popover"]');
    expect(el.getAttribute('data-slot')).toBe('popover');
    expect(el.classList).toContain('test-extra');
  });
});
