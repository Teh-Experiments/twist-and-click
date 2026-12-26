import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAlertDialogHeader } from './hlm-alert-dialog-header.directive';

@Component({
  imports: [HlmAlertDialogHeader],
  template: '<div hlmAlertDialogHeader class="test-extra"></div>',
})
class Host {}

describe('HlmAlertDialogHeader', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="alert-dialog-header"]',
    );
    expect(el.getAttribute('data-slot')).toBe('alert-dialog-header');
    expect(el.classList).toContain('grid');
    expect(el.classList).toContain('test-extra');
  });
});
