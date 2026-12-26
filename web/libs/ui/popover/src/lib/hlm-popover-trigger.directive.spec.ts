import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmPopoverTrigger } from './hlm-popover-trigger.directive';

@Component({
  imports: [HlmPopoverTrigger],
  template: '<button hlmPopoverTrigger class="test-extra"></button>',
})
class Host {}

describe('HlmPopoverTrigger', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="popover-trigger"]');
    expect(el.getAttribute('data-slot')).toBe('popover-trigger');
    expect(el.classList).toContain('test-extra');
  });
});
