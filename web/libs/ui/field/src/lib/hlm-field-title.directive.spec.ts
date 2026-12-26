import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmFieldTitle } from './hlm-field-title.directive';

@Component({
  imports: [HlmFieldTitle],
  template: '<div hlmFieldTitle class="test-extra"></div>',
})
class Host {}

describe('HlmFieldTitle', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="field-label"]');
    expect(el.getAttribute('data-slot')).toBe('field-label');
    expect(el.classList).toContain('gap-2');
    expect(el.classList).toContain('test-extra');
  });
});
