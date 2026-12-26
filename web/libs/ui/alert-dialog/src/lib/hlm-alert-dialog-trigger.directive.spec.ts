import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAlertDialogTrigger } from './hlm-alert-dialog-trigger.directive';

@Component({
  imports: [HlmAlertDialogTrigger],
  template: '<button hlmAlertDialogTrigger class="test-extra"></button>',
})
class Host {}

describe('HlmAlertDialogTrigger', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="alert-dialog-trigger"]',
    );
    expect(el.getAttribute('data-slot')).toBe('alert-dialog-trigger');
    expect(el.classList).toContain('test-extra');
  });
});
