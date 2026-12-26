import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmEmpty } from './hlm-empty.directive';

@Component({
  imports: [HlmEmpty],
  template: '<div hlmEmpty class="test-extra"></div>',
})
class Host {}

describe('HlmEmpty', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="empty"]');
    expect(el.getAttribute('data-slot')).toBe('empty');
    expect(el.classList).toContain('gap-4');
    expect(el.classList).toContain('test-extra');
  });
});
