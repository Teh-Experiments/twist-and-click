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
  it('keeps the classes given to each part', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'alert-action',
      'alert-description',
      'alert-title',
      'alert',
    ]);
  });
});
