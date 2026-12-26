import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmAlert } from './hlm-alert.directive';

@Component({
  imports: [HlmAlert],
  template: '<hlm-alert class="test-extra"></hlm-alert>',
})
class Host {}

describe('HlmAlert', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="alert"]');
    expect(el.getAttribute('data-slot')).toBe('alert');
    expect(el.classList).toContain('grid');
    expect(el.classList).toContain('test-extra');
  });
});
