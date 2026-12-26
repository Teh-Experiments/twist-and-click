import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTBody } from './hlm-t-body.directive';

@Component({
  imports: [HlmTBody],
  template: '<tbody hlmTBody class="test-extra"></tbody>',
})
class Host {}

describe('HlmTBody', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="table-body"]');
    expect(el.getAttribute('data-slot')).toBe('table-body');
    expect(el.classList).toContain('[&_tr:last-child]:border-0');
    expect(el.classList).toContain('test-extra');
  });
});
