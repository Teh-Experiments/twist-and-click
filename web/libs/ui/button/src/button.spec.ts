import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmButton, injectBrnButtonConfig, provideBrnButtonConfig } from './index';

@Component({
  imports: [HlmButton],
  template: '<button hlmBtn [variant]="variant()" size="sm" class="test-extra">Save</button>',
})
class Host {
  readonly variant = signal<'default' | 'outline'>('default');
  readonly button = viewChild.required(HlmButton);
}

function render() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el: HTMLButtonElement = fixture.nativeElement.querySelector('[data-slot="button"]');
  return { fixture, host: fixture.componentInstance, el };
}

describe('HlmButton', () => {
  it('HlmButton styles the button in its variant and size, keeping the classes it is given', () => {
    const { fixture, host, el } = render();
    expect(el.classList).toContain('rounded-pill');
    expect(el.classList).toContain('bg-primary');
    expect(el.classList).toContain('h-9');
    expect(el.classList).toContain('test-extra');
    host.variant.set('outline');
    fixture.detectChanges();
    expect(el.classList).toContain('border-border');
    expect(el.classList).not.toContain('bg-primary');
  });

  it('HlmButton takes extra classes from the components that wrap it', () => {
    const { fixture, host, el } = render();
    host.button().setClass('w-full');
    fixture.detectChanges();
    expect(el.classList).toContain('w-full');
  });

  it('button config defaults to the default variant and size', () => {
    expect(TestBed.runInInjectionContext(injectBrnButtonConfig)).toEqual({
      variant: 'default',
      size: 'default',
    });
  });

  it('button config takes what a provider sets, keeping the rest', () => {
    TestBed.configureTestingModule({ providers: [provideBrnButtonConfig({ variant: 'ghost' })] });
    expect(TestBed.runInInjectionContext(injectBrnButtonConfig)).toEqual({
      variant: 'ghost',
      size: 'default',
    });
  });
});
