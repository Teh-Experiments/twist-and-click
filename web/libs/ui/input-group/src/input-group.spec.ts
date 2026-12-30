import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HlmInputGroup,
  HlmInputGroupAddon,
  HlmInputGroupButton,
  HlmInputGroupInput,
  HlmInputGroupText,
  HlmInputGroupTextarea,
} from './index';

@Component({
  imports: [
    HlmInputGroupAddon,
    HlmInputGroupInput,
    HlmInputGroupText,
    HlmInputGroupTextarea,
    HlmInputGroup,
  ],
  template: `
    <div hlmInputGroupAddon class="mine"></div>
    <input hlmInputGroupInput class="mine" />
    <div hlmInputGroupText class="mine"></div>
    <textarea hlmInputGroupTextarea class="mine"></textarea>
    <div hlmInputGroup class="mine"></div>
  `,
})
class Parts {}

@Component({
  imports: [HlmInputGroupButton],
  template: '<button hlmInputGroupButton [size]="size()" class="test-extra">Go</button>',
})
class Host {
  readonly size = signal<'xs' | 'icon-sm'>('xs');
}

describe('HlmInputGroup', () => {
  it('keeps the classes given to each part', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'input-group-addon',
      'input-group-control',
      null,
      'input-group-control',
      'input-group',
    ]);
  });

  it('HlmInputGroupButton is a small ghost button that never submits by itself', () => {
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
