import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmFieldGroup } from './hlm-field-group.directive';

@Component({
  imports: [HlmFieldGroup],
  template: '<div hlmFieldGroup class="test-extra"></div>',
})
class Host {}

describe('HlmFieldGroup', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="field-group"]');
    expect(el.getAttribute('data-slot')).toBe('field-group');
    expect(el.classList).toContain('gap-7');
    expect(el.classList).toContain('test-extra');
  });
});
