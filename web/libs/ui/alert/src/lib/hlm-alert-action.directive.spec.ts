import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAlertAction } from './hlm-alert-action.directive';

@Component({
  imports: [HlmAlertAction],
  template: '<div hlmAlertAction class="test-extra"></div>',
})
class Host {}

describe('HlmAlertAction', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="alert-action"]');
    expect(el.getAttribute('data-slot')).toBe('alert-action');
    expect(el.classList).toContain('absolute');
    expect(el.classList).toContain('test-extra');
  });
});
