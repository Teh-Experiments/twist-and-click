import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmField } from './hlm-field.directive';

@Component({
  imports: [HlmField],
  template: '<div hlmField class="test-extra"></div>',
})
class Host {}

describe('HlmField', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="field"]');
    expect(el.getAttribute('data-slot')).toBe('field');
    expect(el.classList).toContain('data-[matches-spartan-invalid=true]:text-destructive');
    expect(el.classList).toContain('test-extra');
  });
});
