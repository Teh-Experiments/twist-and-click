import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmEmptyTitle } from './hlm-empty-title.directive';

@Component({
  imports: [HlmEmptyTitle],
  template: '<div hlmEmptyTitle class="test-extra"></div>',
})
class Host {}

describe('HlmEmptyTitle', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="empty-title"]');
    expect(el.getAttribute('data-slot')).toBe('empty-title');
    expect(el.classList).toContain('text-lg');
    expect(el.classList).toContain('test-extra');
  });
});
