import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTextarea } from './hlm-textarea.directive';

@Component({
  imports: [HlmTextarea],
  template: '<div hlmTextarea class="test-extra"></div>',
})
class Host {}

describe('HlmTextarea', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="textarea"]');
    expect(el.getAttribute('data-slot')).toBe('textarea');
    expect(el.classList).toContain('border-input');
    expect(el.classList).toContain('test-extra');
  });
});
