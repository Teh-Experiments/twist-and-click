import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAlert, HlmAlertAction, HlmAlertDescription, HlmAlertTitle } from './index';

@Component({
  imports: [HlmAlertAction, HlmAlertDescription, HlmAlertTitle, HlmAlert],
  template: `
    <div hlmAlertAction class="mine"></div>
    <div hlmAlertDescription class="mine"></div>
    <div hlmAlertTitle class="mine"></div>
    <hlm-alert class="mine"></hlm-alert>
  `,
})
class Parts {}

describe('HlmAlert', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'alert-action',
      'alert-description',
      'alert-title',
      'alert',
    ]);
    // None is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([]);
  });
});
