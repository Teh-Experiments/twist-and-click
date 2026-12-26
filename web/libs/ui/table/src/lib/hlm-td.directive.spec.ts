import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTd } from './hlm-td.directive';

@Component({
  imports: [HlmTd],
  template: '<td hlmTd class="test-extra"></td>',
})
class Host {}

describe('HlmTd', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="table-cell"]');
    expect(el.getAttribute('data-slot')).toBe('table-cell');
    expect(el.classList).toContain('p-2');
    expect(el.classList).toContain('test-extra');
  });
});
