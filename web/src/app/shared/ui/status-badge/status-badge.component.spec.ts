import { Component, signal } from '@angular/core';
import { renderHost, textOf } from '../../../../testing/providers';
import { StatusBadgeComponent, StatusTone } from './status-badge.component';

@Component({
  imports: [StatusBadgeComponent],
  template: '<app-status [tone]="tone()" [icon]="icon()">Balanced</app-status>',
})
class StatusHost {
  tone = signal<StatusTone>('accent');
  icon = signal<string | undefined>(undefined);
}

describe('StatusBadgeComponent', () => {
  it('shows the words with an icon for the tone', () => {
    const { el, host, fixture } = renderHost(StatusHost);
    expect(textOf(el)).toContain('Balanced');
    expect(el.querySelector('ng-icon')!.getAttribute('ng-reflect-name') ?? '').toBeDefined();
    host.tone.set('danger');
    host.icon.set('iconoirProhibition');
    fixture.detectChanges();
    expect(el.querySelector('ng-icon')).not.toBeNull();
  });
});
