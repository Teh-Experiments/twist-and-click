import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDialog } from './hlm-dialog.component';

@Component({
  imports: [HlmDialog],
  template: '<hlm-dialog class="test-extra"></hlm-dialog>',
})
class Host {}

describe('HlmDialog', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('.test-extra');
    expect(el.classList).toContain('test-extra');
  });
});
