import { Component, signal } from '@angular/core';
import { notFoundError } from '../../../../testing/auth.fixtures';
import { clickButton, renderHost, textOf } from '../../../../testing/providers';
import { PageFailedComponent } from './page-failed.component';

@Component({
  imports: [PageFailedComponent],
  template: `<app-page-failed
    back="/student/recaps"
    list="recaps.title"
    goneTitle="recaps.notFound"
    [error]="error()"
    [missing]="missing()"
    (retry)="tries = tries + 1"
  />`,
})
class Host {
  readonly error = signal<unknown>(new Error('x'));
  readonly missing = signal(false);
  tries = 0;
}

describe('PageFailedComponent', () => {
  it('offers to try again under the list it belongs to', () => {
    const { el, host } = renderHost(Host);
    expect(textOf(el.querySelector('h1')!).trim()).toBe('recaps.title');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/student/recaps');
    clickButton(el, 'common.tryAgain');
    expect(host.tries).toBe(1);
  });

  it.each([
    ['the server has no such thing', (h: Host) => h.error.set(notFoundError)],
    ['the page did not find it', (h: Host) => h.missing.set(true)],
  ])('says it is gone, with the way back, when %s', (_, set) => {
    const { el, host, fixture } = renderHost(Host);
    set(host);
    fixture.detectChanges();
    expect(textOf(el.querySelector('h1')!).trim()).toBe('recaps.notFound');
    expect(textOf(el)).toContain('common.notFoundHelp');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/student/recaps');
    expect(el.querySelector('button')).toBeNull();
  });
});
