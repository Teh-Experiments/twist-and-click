import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmEmptyContent } from './hlm-empty-content.directive';

@Component({
  imports: [HlmEmptyContent],
  template: '<div hlmEmptyContent class="test-extra"></div>',
})
class Host {}

describe('HlmEmptyContent', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="empty-content"]');
    expect(el.getAttribute('data-slot')).toBe('empty-content');
    expect(el.classList).toContain('gap-4');
    expect(el.classList).toContain('test-extra');
  });
});
