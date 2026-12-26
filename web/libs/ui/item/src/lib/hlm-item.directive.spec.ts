import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmItem } from './hlm-item.directive';

@Component({
  imports: [HlmItem],
  template: '<div hlmItem class="test-extra"></div>',
})
class Host {}

describe('HlmItem', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="item"]');
    expect(el.getAttribute('data-slot')).toBe('item');
    expect(el.classList).toContain('[a]:hover:bg-muted');
    expect(el.classList).toContain('test-extra');
  });
});
