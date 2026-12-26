import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAlertTitle } from './hlm-alert-title.directive';

@Component({
  imports: [HlmAlertTitle],
  template: '<div hlmAlertTitle class="test-extra"></div>',
})
class Host {}

describe('HlmAlertTitle', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="alert-title"]');
    expect(el.getAttribute('data-slot')).toBe('alert-title');
    expect(el.classList).toContain('font-medium');
    expect(el.classList).toContain('test-extra');
  });
});
