import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmCardContent } from './hlm-card-content.directive';

@Component({
  imports: [HlmCardContent],
  template: '<div hlmCardContent class="test-extra"></div>',
})
class Host {}

describe('HlmCardContent', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="card-content"]');
    expect(el.getAttribute('data-slot')).toBe('card-content');
    expect(el.classList).toContain('px-(--card-spacing)');
    expect(el.classList).toContain('test-extra');
  });
});
