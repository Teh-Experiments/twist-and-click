import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTFoot } from './hlm-t-foot.directive';

@Component({
  imports: [HlmTFoot],
  template: '<tfoot hlmTFoot class="test-extra"></tfoot>',
})
class Host {}

describe('HlmTFoot', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="table-footer"]');
    expect(el.getAttribute('data-slot')).toBe('table-footer');
    expect(el.classList).toContain('bg-muted/50');
    expect(el.classList).toContain('test-extra');
  });
});
