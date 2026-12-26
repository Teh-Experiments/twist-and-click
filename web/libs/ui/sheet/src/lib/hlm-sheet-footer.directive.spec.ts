import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSheetFooter } from './hlm-sheet-footer.directive';

@Component({
  imports: [HlmSheetFooter],
  template: '<div hlmSheetFooter class="test-extra"></div>',
})
class Host {}

describe('HlmSheetFooter', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="sheet-footer"]');
    expect(el.getAttribute('data-slot')).toBe('sheet-footer');
    expect(el.classList).toContain('gap-2');
    expect(el.classList).toContain('test-extra');
  });
});
