import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSheetTrigger } from './hlm-sheet-trigger.directive';

@Component({
  imports: [HlmSheetTrigger],
  template: '<button hlmSheetTrigger class="test-extra"></button>',
})
class Host {}

describe('HlmSheetTrigger', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="sheet-trigger"]');
    expect(el.getAttribute('data-slot')).toBe('sheet-trigger');
    expect(el.classList).toContain('test-extra');
  });
});
