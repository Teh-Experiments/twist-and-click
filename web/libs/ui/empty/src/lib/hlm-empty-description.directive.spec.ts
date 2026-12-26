import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmEmptyDescription } from './hlm-empty-description.directive';

@Component({
  imports: [HlmEmptyDescription],
  template: '<div hlmEmptyDescription class="test-extra"></div>',
})
class Host {}

describe('HlmEmptyDescription', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="empty-description"]');
    expect(el.getAttribute('data-slot')).toBe('empty-description');
    expect(el.classList).toContain('text-sm/relaxed');
    expect(el.classList).toContain('test-extra');
  });
});
