import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmFieldSeparator } from './hlm-field-separator.component';

@Component({
  imports: [HlmFieldSeparator],
  template: '<hlm-field-separator class="test-extra"></hlm-field-separator>',
})
class Host {}

describe('HlmFieldSeparator', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="field-separator"]');
    expect(el.getAttribute('data-slot')).toBe('field-separator');
    expect(el.classList).toContain('-my-2');
    expect(el.classList).toContain('test-extra');
  });
});
