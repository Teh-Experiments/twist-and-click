import { Component, signal } from '@angular/core';
import { ThemeMode } from '../../core/models/theme.model';
import { clickButton, findButton, renderHost, settle } from '../../../testing/providers';
import { ThemeModesComponent } from './theme-modes.component';

@Component({
  imports: [ThemeModesComponent],
  template: `<app-theme-modes [mode]="mode()" label="Mode" (picked)="pick($event)" />`,
})
class Host {
  readonly mode = signal<ThemeMode>('light');
  readonly picks: ThemeMode[] = [];
  pick(mode: ThemeMode): void {
    this.picks.push(mode);
    this.mode.set(mode);
  }
}

describe('ThemeModesComponent', () => {
  it('shows which mode is on and tells which one is picked', async () => {
    const { fixture, host, el } = renderHost(Host);
    const pressed = (text: string) => findButton(el, text).getAttribute('aria-pressed');
    await settle(fixture);
    expect(el.querySelector('[role="group"]')!.getAttribute('aria-label')).toBe('Mode');
    expect(pressed('theme.light')).toBe('true');

    clickButton(el, 'theme.dark');
    await settle(fixture);
    expect(host.picks).toEqual(['dark']);
    expect(pressed('theme.dark')).toBe('true');
    expect(pressed('theme.light')).toBe('false');

    // Pressing the one that is on leaves it on.
    clickButton(el, 'theme.dark');
    await settle(fixture);
    expect(host.picks).toEqual(['dark']);
    expect(pressed('theme.dark')).toBe('true');
  });
});
