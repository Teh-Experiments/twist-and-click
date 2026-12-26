import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmCardAction } from './hlm-card-action.directive';

@Component({
  imports: [HlmCardAction],
  template: '<div hlmCardAction class="test-extra"></div>',
})
class Host {}

describe('HlmCardAction', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="card-action"]');
    expect(el.getAttribute('data-slot')).toBe('card-action');
    expect(el.classList).toContain('col-start-2');
    expect(el.classList).toContain('test-extra');
  });
});
