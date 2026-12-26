import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmFieldDescription } from './hlm-field-description.directive';

@Component({
  imports: [HlmFieldDescription],
  template: '<div hlmFieldDescription class="test-extra"></div>',
})
class Host {}

describe('HlmFieldDescription', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="field-description"]');
    expect(el.getAttribute('data-slot')).toBe('field-description');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
  });
});
