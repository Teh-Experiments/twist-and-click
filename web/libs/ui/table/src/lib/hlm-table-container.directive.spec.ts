import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTableContainer } from './hlm-table-container.directive';

@Component({
  imports: [HlmTableContainer],
  template: '<div hlmTableContainer class="test-extra"></div>',
})
class Host {}

describe('HlmTableContainer', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="table-container"]');
    expect(el.getAttribute('data-slot')).toBe('table-container');
    expect(el.classList).toContain('relative');
    expect(el.classList).toContain('test-extra');
  });
});
