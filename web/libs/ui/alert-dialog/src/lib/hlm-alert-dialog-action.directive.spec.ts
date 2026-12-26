import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAlertDialogAction } from './hlm-alert-dialog-action.directive';

@Component({
  imports: [HlmAlertDialogAction],
  template: '<button hlmAlertDialogAction class="test-extra"></button>',
})
class Host {}

describe('HlmAlertDialogAction', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="alert-dialog-action"]',
    );
    expect(el.getAttribute('data-slot')).toBe('alert-dialog-action');
    expect(el.classList).toContain('test-extra');
  });
});
