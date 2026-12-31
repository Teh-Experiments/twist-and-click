import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { school } from '../../../../testing/fixtures';
import { renderHost, textOf } from '../../../../testing/providers';
import { SessionService } from '../../../core/session.service';
import { TellBoxComponent } from './tell-box.component';

@Component({
  imports: [TellBoxComponent],
  template: `<app-tell-box
    inputId="tell"
    label="Tell them"
    [hint]="hint()"
    [(checked)]="notify"
  />`,
})
class Host {
  readonly notify = signal(true);
  readonly hint = signal('');
}

describe('TellBoxComponent', () => {
  it('is a box with its label and, if any, what they are told', () => {
    const { el, host, fixture } = renderHost(Host);
    expect(textOf(el)).toBe('Tell them');
    el.querySelector<HTMLElement>('#tell')!.click();
    expect(host.notify()).toBe(false);
    host.hint.set('By email');
    fixture.detectChanges();
    expect(textOf(el)).toContain('By email');
  });

  it('says that the school has no email yet, to whoever is told so', () => {
    const { el, fixture } = renderHost(Host);
    const off = () => el.querySelector('[data-testid=mail-off]');
    const configured = (mail_configured: boolean | null) => {
      TestBed.inject(SessionService).school.set(school({ mail_configured }));
      fixture.detectChanges();
    };
    configured(true);
    expect(off()).toBeNull();
    configured(null);
    expect(off()).toBeNull();
    configured(false);
    expect(off()).not.toBeNull();
  });
});
