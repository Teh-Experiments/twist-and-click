import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDialogFooter } from './hlm-dialog-footer.directive';

@Component({
  imports: [HlmDialogFooter],
  template: '<div hlmDialogFooter class="test-extra"></div>',
})
class Host {}

describe('HlmDialogFooter', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="dialog-footer"]');
    expect(el.getAttribute('data-slot')).toBe('dialog-footer');
    expect(el.classList).toContain('flex');
    expect(el.classList).toContain('test-extra');
  });
});
