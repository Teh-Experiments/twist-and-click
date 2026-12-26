import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAlertDialog } from './hlm-alert-dialog.component';

@Component({
  imports: [HlmAlertDialog],
  template: '<hlm-alert-dialog class="test-extra"></hlm-alert-dialog>',
})
class Host {}

describe('HlmAlertDialog', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('.test-extra');
    expect(el.classList).toContain('test-extra');
  });
});
