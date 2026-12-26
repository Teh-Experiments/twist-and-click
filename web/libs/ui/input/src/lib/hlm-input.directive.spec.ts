import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmInput } from './hlm-input.directive';

@Component({
  imports: [HlmInput],
  template: '<div hlmInput class="test-extra"></div>',
})
class Host {}

describe('HlmInput', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="input"]');
    expect(el.getAttribute('data-slot')).toBe('input');
    expect(el.classList).toContain('dark:bg-input/30');
    expect(el.classList).toContain('test-extra');
  });
});
