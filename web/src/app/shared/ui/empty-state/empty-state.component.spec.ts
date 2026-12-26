import { Component, signal } from '@angular/core';
import { renderHost, textOf } from '../../../../testing/providers';
import { EmptyStateComponent } from './empty-state.component';

@Component({
  imports: [EmptyStateComponent],
  template: '<app-empty title="Nothing yet" [text]="text()" />',
})
class EmptyHost {
  text = signal<string | null>('Add the first one');
}

describe('EmptyStateComponent', () => {
  it('shows a title and an optional text', () => {
    const { el, host, fixture } = renderHost(EmptyHost);
    expect(textOf(el)).toContain('Nothing yet');
    expect(textOf(el)).toContain('Add the first one');
    host.text.set(null);
    fixture.detectChanges();
    expect(textOf(el)).not.toContain('Add the first one');
  });

  it('puts the icon on the brand colour by default', () => {
    const { el } = renderHost(EmptyHost);
    expect(el.querySelector('ng-icon')!.closest('.bg-primary')).not.toBeNull();
  });
});
