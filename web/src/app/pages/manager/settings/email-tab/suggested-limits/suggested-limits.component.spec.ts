import { TestBed } from '@angular/core/testing';
import { clickButton, provideTestApp, textOf } from '../../../../../../testing/providers';
import { SuggestedLimitsComponent } from './suggested-limits.component';

describe('SuggestedLimitsComponent', () => {
  function render(server: string) {
    TestBed.configureTestingModule({
      imports: [SuggestedLimitsComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(SuggestedLimitsComponent);
    fixture.componentRef.setInput('server', server);
    const chosen = vi.fn();
    fixture.componentInstance.chosen.subscribe(chosen);
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, chosen };
  }

  it('offers one limit for each kind of account of a known provider', () => {
    const { el, chosen } = render(' SMTP.gmail.com ');
    expect(el.querySelectorAll('button')).toHaveLength(2);
    clickButton(el, 'settings.outbox.perDay');
    expect(chosen).toHaveBeenCalledWith({ key: 'gmail', per: 'day', emails: 400 });
  });

  it.each([
    ['smtp.ionos.es', 'settings.outbox.perHour'],
    ['smtp.ionos.co.uk', 'settings.outbox.perHour'],
    ['ssl0.ovh.net', 'settings.outbox.perHour'],
    ['smtp.hostinger.com', 'settings.outbox.perDay'],
    ['smtp-relay.brevo.com', 'settings.outbox.perDay'],
  ])('knows how %s counts', (server, text) => {
    expect(textOf(render(server).el)).toContain(text);
  });

  it.each(['', 'mail.myschool.com', 'smtp.gmail.com.example.com'])(
    'shows nothing for "%s"',
    (server) => {
      expect(textOf(render(server).el).trim()).toBe('');
    },
  );
});
