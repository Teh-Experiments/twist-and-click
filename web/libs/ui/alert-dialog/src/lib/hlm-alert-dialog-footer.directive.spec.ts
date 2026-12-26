import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAlertDialogFooter } from './hlm-alert-dialog-footer.directive';

@Component({
  imports: [HlmAlertDialogFooter],
  template: '<div hlmAlertDialogFooter class="test-extra"></div>',
})
class Host {}

describe('HlmAlertDialogFooter', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="alert-dialog-footer"]',
    );
    expect(el.getAttribute('data-slot')).toBe('alert-dialog-footer');
    expect(el.classList).toContain('flex');
    expect(el.classList).toContain('test-extra');
  });
});
