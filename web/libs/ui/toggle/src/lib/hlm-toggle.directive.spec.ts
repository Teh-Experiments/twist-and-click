import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmToggle } from './hlm-toggle.directive';

@Component({
  imports: [HlmToggle],
  template: '<button hlmToggle class="test-extra"></button>',
})
class Host {}

describe('HlmToggle', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="toggle"]');
    expect(el.getAttribute('data-slot')).toBe('toggle');
    expect(el.classList).toContain('hover:text-foreground');
    expect(el.classList).toContain('test-extra');
  });
});
