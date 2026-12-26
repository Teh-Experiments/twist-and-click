import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSheet } from './hlm-sheet.component';

@Component({
  imports: [HlmSheet],
  template: '<hlm-sheet class="test-extra"></hlm-sheet>',
})
class Host {}

describe('HlmSheet', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('.test-extra');
    expect(el.classList).toContain('test-extra');
  });
});
