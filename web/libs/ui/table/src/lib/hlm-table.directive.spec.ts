import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTable } from './hlm-table.directive';

@Component({
  imports: [HlmTable],
  template: '<table hlmTable class="test-extra"></table>',
})
class Host {}

describe('HlmTable', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="table"]');
    expect(el.getAttribute('data-slot')).toBe('table');
    expect(el.classList).toContain('w-full');
    expect(el.classList).toContain('test-extra');
  });
});
