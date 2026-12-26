import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ThemeMode } from '../../../../../core/models/theme.model';
import { ThemeService } from '../../../../../core/theme.service';
import { clickButton, renderHost, settle } from '../../../../../../testing/providers';
import { ThemeLockComponent } from './theme-lock.component';

@Component({
  imports: [ThemeLockComponent],
  template: `<app-theme-lock [lock]="lock()" (picked)="lock.set($event)" />`,
})
class Host {
  readonly lock = signal<ThemeMode | null>(null);
}

describe('ThemeLockComponent', () => {
  // A mode another spec picked on this device would be the one on screen.
  beforeEach(() => localStorage.clear());

  const freeSwitch = (el: HTMLElement) => el.querySelector<HTMLElement>('[role="switch"]')!;

  it('offers a mode for everyone once people cannot choose, starting from the one on screen', async () => {
    const { fixture, host, el } = renderHost(Host);
    await settle(fixture);
    expect(freeSwitch(el).getAttribute('aria-checked')).toBe('true');
    expect(el.querySelector('app-theme-modes')).toBeNull();

    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
    freeSwitch(el).click();
    await settle(fixture);
    expect(host.lock()).toBe('light');
    // Clear of the bar with Save, which comes up in the same place.
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });

    clickButton(el, 'theme.system');
    await settle(fixture);
    expect(host.lock()).toBe('system');

    freeSwitch(el).click();
    await settle(fixture);
    expect(host.lock()).toBeNull();
    expect(el.querySelector('app-theme-modes')).toBeNull();
  });

  it('starts from dark when that is what the manager sees', async () => {
    const { fixture, host, el } = renderHost(Host);
    TestBed.inject(ThemeService).dark.set(true);
    freeSwitch(el).click();
    await settle(fixture);
    expect(host.lock()).toBe('dark');
  });
});
