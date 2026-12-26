import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmFieldSet } from './hlm-field-set.directive';

@Component({
  imports: [HlmFieldSet],
  template: '<fieldset hlmFieldSet class="test-extra"></fieldset>',
})
class Host {}

describe('HlmFieldSet', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="field-set"]');
    expect(el.getAttribute('data-slot')).toBe('field-set');
    expect(el.classList).toContain('gap-6');
    expect(el.classList).toContain('test-extra');
  });
});
