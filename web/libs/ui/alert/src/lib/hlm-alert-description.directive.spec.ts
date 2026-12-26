import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAlertDescription } from './hlm-alert-description.directive';

@Component({
  imports: [HlmAlertDescription],
  template: '<div hlmAlertDescription class="test-extra"></div>',
})
class Host {}

describe('HlmAlertDescription', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="alert-description"]');
    expect(el.getAttribute('data-slot')).toBe('alert-description');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
  });
});
