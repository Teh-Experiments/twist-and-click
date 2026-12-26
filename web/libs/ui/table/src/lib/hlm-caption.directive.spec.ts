import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmCaption } from './hlm-caption.directive';

@Component({
  imports: [HlmCaption],
  template: '<caption hlmCaption class="test-extra"></caption>',
})
class Host {}

describe('HlmCaption', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('[data-slot="table-caption"]');
    expect(el.getAttribute('data-slot')).toBe('table-caption');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
  });
});
