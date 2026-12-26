import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmFieldContent } from './hlm-field-content.directive';

@Component({
  imports: [HlmFieldContent],
  template: '<div hlmFieldContent class="test-extra"></div>',
})
class Host {}

describe('HlmFieldContent', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="field-content"]');
    expect(el.getAttribute('data-slot')).toBe('field-content');
    expect(el.classList).toContain('gap-1');
    expect(el.classList).toContain('test-extra');
  });
});
