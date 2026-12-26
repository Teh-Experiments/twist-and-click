import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmCardHeader } from './hlm-card-header.directive';

@Component({
  imports: [HlmCardHeader],
  template: '<div hlmCardHeader class="test-extra"></div>',
})
class Host {}

describe('HlmCardHeader', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="card-header"]');
    expect(el.getAttribute('data-slot')).toBe('card-header');
    expect(el.classList).toContain('gap-1');
    expect(el.classList).toContain('test-extra');
  });
});
