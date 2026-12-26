import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmInputGroup } from './hlm-input-group.directive';

@Component({
  imports: [HlmInputGroup],
  template: '<div hlmInputGroup class="test-extra"></div>',
})
class Host {}

describe('HlmInputGroup', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="input-group"]');
    expect(el.getAttribute('data-slot')).toBe('input-group');
    expect(el.classList).toContain('border-input');
    expect(el.classList).toContain('test-extra');
  });
});
