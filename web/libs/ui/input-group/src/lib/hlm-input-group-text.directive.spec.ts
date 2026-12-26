import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmInputGroupText } from './hlm-input-group-text.directive';

@Component({
  imports: [HlmInputGroupText],
  template: '<div hlmInputGroupText class="test-extra"></div>',
})
class Host {}

describe('HlmInputGroupText', () => {
  it('styles its element and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement.querySelector('.test-extra');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
  });
});
