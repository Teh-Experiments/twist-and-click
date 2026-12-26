import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmFieldError } from './hlm-field-error.component';

@Component({
  imports: [HlmFieldError],
  template: '<hlm-field-error class="test-extra"></hlm-field-error>',
})
class Host {}

describe('HlmFieldError', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="field-error"]');
    expect(el.getAttribute('data-slot')).toBe('field-error');
    expect(el.classList).toContain('text-destructive');
    expect(el.classList).toContain('test-extra');
  });
});
