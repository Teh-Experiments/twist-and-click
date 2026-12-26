import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmFieldLabel } from './hlm-field-label.directive';

@Component({
  imports: [HlmFieldLabel],
  template: '<div hlmFieldLabel class="test-extra"></div>',
})
class Host {}

describe('HlmFieldLabel', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="field-label"]');
    expect(el.getAttribute('data-slot')).toBe('field-label');
    expect(el.classList).toContain('has-data-checked:bg-primary/5');
    expect(el.classList).toContain('test-extra');
  });
});
