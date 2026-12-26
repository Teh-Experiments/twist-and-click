import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmFieldLegend } from './hlm-field-legend.directive';

@Component({
  imports: [HlmFieldLegend],
  template: '<legend hlmFieldLegend class="test-extra"></legend>',
})
class Host {}

describe('HlmFieldLegend', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="field-legend"]');
    expect(el.getAttribute('data-slot')).toBe('field-legend');
    expect(el.classList).toContain('mb-3');
    expect(el.classList).toContain('test-extra');
  });
});
