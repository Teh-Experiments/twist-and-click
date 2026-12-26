import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTh } from './hlm-th.directive';

@Component({
  imports: [HlmTh],
  template: '<th hlmTh class="test-extra"></th>',
})
class Host {}

describe('HlmTh', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="table-head"]');
    expect(el.getAttribute('data-slot')).toBe('table-head');
    expect(el.classList).toContain('text-foreground');
    expect(el.classList).toContain('test-extra');
  });
});
