import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmCard } from './hlm-card.directive';

@Component({
  imports: [HlmCard],
  template: '<div hlmCard class="test-extra"></div>',
})
class Host {}

describe('HlmCard', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="card"]');
    expect(el.getAttribute('data-slot')).toBe('card');
    expect(el.classList).toContain('ring-border');
    expect(el.classList).toContain('test-extra');
  });
});
