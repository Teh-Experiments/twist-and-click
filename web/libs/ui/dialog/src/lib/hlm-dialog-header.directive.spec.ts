import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDialogHeader } from './hlm-dialog-header.directive';

@Component({
  imports: [HlmDialogHeader],
  template: '<div hlmDialogHeader class="test-extra"></div>',
})
class Host {}

describe('HlmDialogHeader', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="dialog-header"]');
    expect(el.getAttribute('data-slot')).toBe('dialog-header');
    expect(el.classList).toContain('gap-2');
    expect(el.classList).toContain('test-extra');
  });
});
