import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTr } from './hlm-tr.directive';

@Component({
  imports: [HlmTr],
  template: '<tr hlmTr class="test-extra"></tr>',
})
class Host {}

describe('HlmTr', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="table-row"]');
    expect(el.getAttribute('data-slot')).toBe('table-row');
    expect(el.classList).toContain('hover:bg-muted/50');
    expect(el.classList).toContain('test-extra');
  });
});
