import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmCardDescription } from './hlm-card-description.directive';

@Component({
  imports: [HlmCardDescription],
  template: '<div hlmCardDescription class="test-extra"></div>',
})
class Host {}

describe('HlmCardDescription', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="card-description"]');
    expect(el.getAttribute('data-slot')).toBe('card-description');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
  });
});
