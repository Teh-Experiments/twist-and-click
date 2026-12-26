import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmInputGroupAddon } from './hlm-input-group-addon.directive';

@Component({
  imports: [HlmInputGroupAddon],
  template: '<div hlmInputGroupAddon class="test-extra"></div>',
})
class Host {}

describe('HlmInputGroupAddon', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="input-group-addon"]');
    expect(el.getAttribute('data-slot')).toBe('input-group-addon');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
  });
});
