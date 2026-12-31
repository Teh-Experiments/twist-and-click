import { TestBed } from '@angular/core/testing';
import { SessionService } from '../../../../core/session.service';
import { SystemApiService } from '../../../../core/system-api.service';
import { SystemInfo } from '../../../../core/school.model';
import { outboxList, systemInfo } from '../../../../../testing/fixtures';
import {
  clickButton,
  fill,
  findButton,
  later,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  submit,
  textOf,
} from '../../../../../testing/providers';
import { EmailTabComponent } from './email-tab.component';

describe('EmailTabComponent', () => {
  async function render(system: SystemInfo = systemInfo()) {
    const api = mockService(SystemApiService, {
      saveMail: systemInfo(),
      sendTestEmail: { sent_to: 'ana@example.com' },
      outbox: outboxList(),
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [EmailTabComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    const fixture = TestBed.createComponent(EmailTabComponent);
    fixture.componentRef.setInput('system', system);
    fixture.componentRef.setInput('open', true);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
      saved,
    };
  }

  beforeEach(() => vi.clearAllMocks());

  it('draws the outbox only while the tab is on screen, so it is fresh each time', async () => {
    const { fixture, el, api } = await render();
    fixture.componentRef.setInput('open', false);
    await settle(fixture);
    expect(el.querySelector('app-outbox-card')).toBeNull();
    fixture.componentRef.setInput('open', true);
    await settle(fixture);
    expect(api.outbox).toHaveBeenCalledTimes(2);
  });

  it('keeps what is typed while it is saving', async () => {
    const { fixture, el, api } = await render();
    const saving = later<SystemInfo>();
    api.saveMail.mockReturnValueOnce(saving.promise);
    fill(el, '#ml-limit', '300');
    fixture.detectChanges();
    fill(el, '#ml-current', 'My-pass-1');
    submit(el);
    fixture.detectChanges();
    fill(el, '#ml-limit', '400');
    saving.resolve(systemInfo());
    await settle(fixture);
    expect(api.saveMail).toHaveBeenCalledTimes(1);
    expect(el.querySelector<HTMLInputElement>('#ml-limit')!.value).toBe('400');
  });

  it('keeps the hourly limit between 10 and 5000', async () => {
    const { fixture, el, api } = await render();
    expect(el.querySelector('app-outbox-card')).not.toBeNull();
    fill(el, '#ml-limit', '5');
    fixture.detectChanges();
    submit(el);
    await settle(fixture);
    expect(api.saveMail).not.toHaveBeenCalled();
    fill(el, '#ml-limit', '300');
    fixture.detectChanges();
    fill(el, '#ml-current', 'My-pass-1');
    submit(el);
    await settle(fixture);
    expect(api.saveMail).toHaveBeenCalledWith(
      expect.objectContaining({ mail_hourly_limit: 300, current_password: 'My-pass-1' }),
    );
  });

  it('puts a suggested limit in its field, and saves none when left empty', async () => {
    const { fixture, el, api } = await render();
    const value = (id: string) => el.querySelector<HTMLInputElement>(id)!.value;
    fill(el, '#ml-host', 'smtp.gmail.com');
    fixture.detectChanges();
    clickButton(el, 'settings.outbox.perDay');
    await settle(fixture);
    expect([value('#ml-limit'), value('#ml-daily')]).toEqual(['100', '400']);
    fill(el, '#ml-host', 'smtp.ionos.es');
    fixture.detectChanges();
    clickButton(el, 'settings.outbox.perHour');
    fill(el, '#ml-daily', '');
    await settle(fixture);
    expect(value('#ml-limit')).toBe('40');
    fill(el, '#ml-current', 'My-pass-1');
    submit(el);
    await settle(fixture);
    expect(api.saveMail).toHaveBeenCalledWith(
      expect.objectContaining({ mail_hourly_limit: 40, mail_daily_limit: null }),
    );
  });

  it('offers to save a suggested limit when nothing else was changed', async () => {
    const system = systemInfo();
    system.mail.account = { ...system.mail.account!, mail_host: 'smtp.gmail.com' };
    const { fixture, el } = await render(system);
    expect(el.querySelector('#ml-current')).toBeNull();
    clickButton(el, 'settings.outbox.perDay');
    await settle(fixture);
    expect(el.querySelector('#ml-current')).not.toBeNull();
    expect(findButton(el, 'common.save').hasAttribute('disabled')).toBe(false);
  });

  it("asks for the manager's own password before saving", async () => {
    const { fixture, el, api } = await render();
    expect(el.querySelector('#ml-current')).toBeNull();
    fill(el, '#ml-host', 'mail.example.com');
    fixture.detectChanges();
    expect(textOf(el)).toContain('settings.system.mailSavePassword');
    submit(el);
    await settle(fixture);
    expect(api.saveMail).not.toHaveBeenCalled();
  });

  it('saves the email account, trimming empty values', async () => {
    const { fixture, el, api, notify, saved } = await render();
    expect(textOf(el)).toContain('settings.system.emailConfigured');
    expect(textOf(el)).toContain('settings.system.mailPasswordKept');
    expect(el.querySelector<HTMLInputElement>('#ml-host')!.value).toBe('smtp.example.com');
    fill(el, '#ml-host', ' mail.example.com ');
    fill(el, '#ml-user', '  ');
    fill(el, '#ml-name', '');
    fixture.detectChanges();
    fill(el, '#ml-current', 'My-pass-1');
    // A test email would use the saved account, not what is typed.
    expect(findButton(el, 'settings.system.sendTest').hasAttribute('disabled')).toBe(true);
    submit(el);
    await settle(fixture);
    expect(api.saveMail).toHaveBeenCalledWith(
      expect.objectContaining({
        mail_host: 'mail.example.com',
        mail_port: 587,
        mail_username: null,
        mail_password: null,
        mail_from_name: null,
        mail_hourly_limit: 100,
      }),
    );
    expect(saved).toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    expect(findButton(el, 'settings.system.sendTest').hasAttribute('disabled')).toBe(false);
  });

  it('refuses a bad sender address and reports failed saves', async () => {
    const { fixture, el, api, notify } = await render();
    fill(el, '#ml-from', 'not an email');
    submit(el);
    await settle(fixture);
    expect(api.saveMail).not.toHaveBeenCalled();
    expect(textOf(el)).toContain('validation.email');
    fill(el, '#ml-from', 'school@example.com');
    fill(el, '#ml-current', 'My-pass-1');
    api.saveMail.mockRejectedValue(new Error('x'));
    submit(el);
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('fills an empty email account with blanks', async () => {
    const empty = systemInfo();
    empty.mail.configured = false;
    empty.mail.account = {
      mail_host: null,
      mail_port: null,
      mail_username: null,
      mail_from_address: null,
      mail_from_name: null,
      mail_hourly_limit: 100,
      mail_daily_limit: null,
      has_password: false,
    };
    const { el } = await render(empty);
    expect(textOf(el)).toContain('settings.system.emailNotConfigured');
    expect(el.querySelector<HTMLInputElement>('#ml-port')!.value).toBe('587');
    expect(el.querySelector<HTMLInputElement>('#ml-host')!.value).toBe('');
  });

  it('sends a test email', async () => {
    const { fixture, el, api, notify } = await render();
    clickButton(el, 'settings.system.sendTest');
    await settle(fixture);
    expect(api.sendTestEmail).toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith('settings.system.testSent');
    // It is in the list under it too.
    expect(api.outbox).toHaveBeenCalledTimes(2);
    api.sendTestEmail.mockRejectedValue(new Error('smtp'));
    await fixture.componentInstance.testEmail();
    expect(notify.error).toHaveBeenCalled();
  });

  it('keeps what is being typed when another section saves', async () => {
    const { fixture, el } = await render();
    fill(el, '#ml-host', 'smtp.typed.example');
    fixture.detectChanges();
    const now = systemInfo();
    fixture.componentRef.setInput('system', { ...now, https: { ...now.https, enabled: true } });
    await settle(fixture);
    expect(el.querySelector<HTMLInputElement>('#ml-host')!.value).toBe('smtp.typed.example');
  });

  it('is closed in the public demo, and says so', async () => {
    const { fixture, el } = await render();
    expect(textOf(el)).not.toContain('demo.noEmail');
    TestBed.inject(SessionService).demo.set(true);
    fixture.detectChanges();
    expect(textOf(el)).toContain('demo.noEmail');
    expect(el.querySelector<HTMLInputElement>('#ml-host')!.disabled).toBe(true);
    expect((findButton(el, 'settings.system.sendTest') as HTMLButtonElement).disabled).toBe(true);
  });
});
