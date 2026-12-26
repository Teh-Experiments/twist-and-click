import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmEmptyHeader } from './hlm-empty-header.directive';

@Component({
  imports: [HlmEmptyHeader],
  template: '<div hlmEmptyHeader class="test-extra"></div>',
})
class Host {}

describe('HlmEmptyHeader', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="empty-header"]');
    expect(el.getAttribute('data-slot')).toBe('empty-header');
    expect(el.classList).toContain('gap-2');
    expect(el.classList).toContain('test-extra');
  });
});
