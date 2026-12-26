import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmInputGroupInput } from './hlm-input-group-input.directive';

@Component({
  imports: [HlmInputGroupInput],
  template: '<input hlmInputGroupInput class="test-extra">',
})
class Host {}

describe('HlmInputGroupInput', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="input-group-control"]',
    );
    expect(el.getAttribute('data-slot')).toBe('input-group-control');
    expect(el.classList).toContain('test-extra');
  });
});
