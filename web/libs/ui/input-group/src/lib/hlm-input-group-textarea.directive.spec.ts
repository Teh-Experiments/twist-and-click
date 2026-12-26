import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmInputGroupTextarea } from './hlm-input-group-textarea.directive';

@Component({
  imports: [HlmInputGroupTextarea],
  template: '<textarea hlmInputGroupTextarea class="test-extra"></textarea>',
})
class Host {}

describe('HlmInputGroupTextarea', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector(
      '[data-slot="input-group-control"]',
    );
    expect(el.getAttribute('data-slot')).toBe('input-group-control');
    expect(el.classList).toContain('rounded-none');
    expect(el.classList).toContain('test-extra');
  });
});
