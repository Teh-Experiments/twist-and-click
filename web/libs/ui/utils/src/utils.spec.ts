import { OVERLAY_DEFAULT_CONFIG } from '@angular/cdk/overlay';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { classes, hlm, provideSpartanHlm } from './index';

@Component({
  selector: 'test-box',
  host: { class: 'own' },
  template: '',
})
class Box {
  readonly big = signal(false);
  constructor() {
    classes(() => ['p-2 text-sm', this.big() ? 'font-bold' : '']);
  }
}

@Component({
  imports: [Box],
  template: '<test-box class="p-8" />',
})
class Host {}

describe('hlm', () => {
  it('joins classes and lets later Tailwind classes win', () => {
    expect(hlm('p-2 text-sm', false && 'hidden', 'p-4')).toBe('text-sm p-4');
  });
});

describe('classes', () => {
  it("merges an element's classes with the ones it is given, and follows signals", () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const box: HTMLElement = fixture.nativeElement.querySelector('test-box');
    expect(box.classList).toContain('text-sm');
    expect(box.classList).toContain('p-8');
    expect(box.classList).not.toContain('p-2');
    const instance = fixture.debugElement.children[0].componentInstance as Box;
    instance.big.set(true);
    fixture.detectChanges();
    expect(box.classList).toContain('font-bold');
  });
});

describe('provideSpartanHlm', () => {
  it('keeps CDK overlays out of the browser popover layer', () => {
    TestBed.configureTestingModule({ providers: [provideSpartanHlm()] });
    expect(TestBed.inject(OVERLAY_DEFAULT_CONFIG)).toEqual({ usePopover: false });
  });
});
