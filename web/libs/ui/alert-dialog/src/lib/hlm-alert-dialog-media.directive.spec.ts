import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAlertDialogMedia } from './hlm-alert-dialog-media.directive';

@Component({
  imports: [HlmAlertDialogMedia],
  template: '<div hlmAlertDialogMedia class="test-extra"></div>',
})
class Host {}

describe('HlmAlertDialogMedia', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="alert-dialog-media"]');
    expect(el.getAttribute('data-slot')).toBe('alert-dialog-media');
    expect(el.classList).toContain('bg-muted');
    expect(el.classList).toContain('test-extra');
  });
});
