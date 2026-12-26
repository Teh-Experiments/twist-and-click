import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmInputGroupButton } from './hlm-input-group-button.directive';

@Component({
  imports: [HlmInputGroupButton],
  template: '<button hlmInputGroupButton [size]="size()" class="test-extra">Go</button>',
})
class Host {
  readonly size = signal<'xs' | 'icon-sm'>('xs');
}

describe('HlmInputGroupButton', () => {
  it('is a small ghost button that never submits by itself', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(el.type).toBe('button');
    expect(el.getAttribute('data-size')).toBe('xs');
    expect(el.classList).toContain('h-6');
    expect(el.classList).toContain('hover:bg-muted');
    expect(el.classList).toContain('test-extra');
    fixture.componentInstance.size.set('icon-sm');
    fixture.detectChanges();
    expect(el.classList).toContain('size-8');
  });
});
