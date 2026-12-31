import { HttpErrorResponse } from '@angular/common/http';
import { Component, signal } from '@angular/core';
import { clickButton, renderHost, textOf } from '../../../../testing/providers';
import { LoadFailedComponent } from './load-failed.component';

@Component({
  imports: [LoadFailedComponent],
  template:
    '<app-load-failed [title]="title()" [inline]="inline()" [error]="error()" (retry)="tries = tries + 1" />',
})
class FailedHost {
  title = signal<string | undefined>(undefined);
  inline = signal(false);
  error = signal<unknown>(null);
  tries = 0;
}

describe('LoadFailedComponent', () => {
  it('says so to everyone and offers to try again', () => {
    const { el, host, fixture } = renderHost(FailedHost);
    expect(el.querySelector('[role=alert]')).not.toBeNull();
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    expect(host.tries).toBe(1);
    host.title.set('Your classes could not be loaded');
    fixture.detectChanges();
    expect(textOf(el)).toContain('Your classes could not be loaded');
  });

  it('says that what was deleted is gone, which trying again would not bring back', () => {
    const { el, host, fixture } = renderHost(FailedHost);
    host.error.set(new HttpErrorResponse({ status: 0 }));
    fixture.detectChanges();
    expect(textOf(el)).toContain('common.loadFailedHelp');
    host.error.set(new HttpErrorResponse({ status: 404 }));
    fixture.detectChanges();
    expect(textOf(el)).toContain('common.notFound');
    expect(textOf(el)).not.toContain('common.loadFailed');
    expect(el.querySelector('button')).toBeNull();
  });

  it('says how long to wait when they asked for too much, not to check the connection', () => {
    const { el, host, fixture } = renderHost(FailedHost);
    const message = 'Too many requests. Try again in 20 seconds.';
    host.error.set(new HttpErrorResponse({ status: 429, error: { message } }));
    fixture.detectChanges();
    expect(textOf(el)).toContain(message);
    expect(textOf(el)).not.toContain('common.loadFailedHelp');
    host.inline.set(true);
    fixture.detectChanges();
    expect(textOf(el)).toContain(message);
    expect(textOf(el)).not.toContain('common.loadFailed');
  });

  it('is a single line inside a card', () => {
    const { el, host, fixture } = renderHost(FailedHost);
    host.inline.set(true);
    fixture.detectChanges();
    expect(el.querySelector('app-empty')).toBeNull();
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    expect(host.tries).toBe(1);
  });
});
