import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDialogTrigger } from './hlm-dialog-trigger.directive';

@Component({
  imports: [HlmDialogTrigger],
  template: '<button hlmDialogTrigger class="test-extra"></button>',
})
class Host {}

describe('HlmDialogTrigger', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="dialog-trigger"]');
    expect(el.getAttribute('data-slot')).toBe('dialog-trigger');
    expect(el.classList).toContain('test-extra');
  });
});
