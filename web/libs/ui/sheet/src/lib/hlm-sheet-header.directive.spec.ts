import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSheetHeader } from './hlm-sheet-header.directive';

@Component({
  imports: [HlmSheetHeader],
  template: '<div hlmSheetHeader class="test-extra"></div>',
})
class Host {}

describe('HlmSheetHeader', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="sheet-header"]');
    expect(el.getAttribute('data-slot')).toBe('sheet-header');
    expect(el.classList).toContain('gap-1.5');
    expect(el.classList).toContain('test-extra');
  });
});
