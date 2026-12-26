import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmCardFooter } from './hlm-card-footer.directive';

@Component({
  imports: [HlmCardFooter],
  template: '<div hlmCardFooter class="test-extra"></div>',
})
class Host {}

describe('HlmCardFooter', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="card-footer"]');
    expect(el.getAttribute('data-slot')).toBe('card-footer');
    expect(el.classList).toContain('rounded-b-xl');
    expect(el.classList).toContain('test-extra');
  });
});
