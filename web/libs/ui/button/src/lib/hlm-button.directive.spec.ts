import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmButton } from './hlm-button.directive';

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
  it('styles the button in its variant and size, keeping the classes it is given', () => {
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

  it('takes extra classes from the components that wrap it', () => {
    const { fixture, host, el } = render();
    host.button().setClass('w-full');
    fixture.detectChanges();
    expect(el.classList).toContain('w-full');
  });
});
