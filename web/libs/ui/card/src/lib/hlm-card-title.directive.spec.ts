import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmCardTitle } from './hlm-card-title.directive';

@Component({
  imports: [HlmCardTitle],
  template: '<div hlmCardTitle class="test-extra"></div>',
})
class Host {}

describe('HlmCardTitle', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="card-title"]');
    expect(el.getAttribute('data-slot')).toBe('card-title');
    expect(el.classList).toContain('text-base');
    expect(el.classList).toContain('test-extra');
  });
});
