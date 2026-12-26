import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmSwitch } from './hlm-switch/hlm-switch.component';

@Component({
  imports: [HlmSwitch],
  template: '<hlm-switch [checked]="true" />',
})
class Host {}

describe('HlmSwitchThumb', () => {
  it('is the round thumb, moved over when the switch is on', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const thumb: HTMLElement = fixture.nativeElement.querySelector('[data-slot="switch-thumb"]');
    expect(thumb.classList).toContain('rounded-full');
    expect(thumb.getAttribute('data-state')).toBe('checked');
  });
});
