import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmToggleGroup } from './hlm-toggle-group.directive';

@Component({
  imports: [HlmToggleGroup],
  template: '<div hlmToggleGroup class="test-extra"></div>',
})
class Host {}

describe('HlmToggleGroup', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="toggle-group"]');
    expect(el.getAttribute('data-slot')).toBe('toggle-group');
    expect(el.classList).toContain('rounded-md');
    expect(el.classList).toContain('test-extra');
  });
});
