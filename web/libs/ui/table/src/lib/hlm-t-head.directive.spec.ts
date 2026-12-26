import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTHead } from './hlm-t-head.directive';

@Component({
  imports: [HlmTHead],
  template: '<thead hlmTHead class="test-extra"></thead>',
})
class Host {}

describe('HlmTHead', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="table-header"]');
    expect(el.getAttribute('data-slot')).toBe('table-header');
    expect(el.classList).toContain('[&_tr]:border-b');
    expect(el.classList).toContain('test-extra');
  });
});
