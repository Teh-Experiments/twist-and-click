import { TestBed } from '@angular/core/testing';
import { SessionService } from '../../../core/session.service';
import { manager } from '../../../../testing/fixtures';
import {
  clickButton,
  fill,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  submit,
  textOf,
} from '../../../../testing/providers';
import { ProfileApiService } from '../../../core/profile-api.service';
import { TwoFactorComponent } from './two-factor.component';

describe('TwoFactorComponent', () => {
  const codes = ['AAAAA-BBBBB', 'CCCCC-DDDDD'];

  function render(user = manager) {
    const profile = mockService(ProfileApiService, {
      startTwoFactor: {
        secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
        uri: 'otpauth://totp/x?secret=J',
      },
      confirmTwoFactor: { recovery_codes: codes, user: { ...user, two_factor: true } },
      disableTwoFactor: null,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [TwoFactorComponent],
      providers: [provideTestApp(), profile.provider, notify.provider],
    });
    TestBed.inject(SessionService).user.set(user);
    const fixture = TestBed.createComponent(TwoFactorComponent);
    fixture.detectChanges();
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      profile: profile.mock,
      notify: notify.mock,
      session: TestBed.inject(SessionService),
    };
  }

  it('turns it on: password, QR code, a first code, then the recovery codes once', async () => {
    const { fixture, el, profile, session } = render();
    expect(textOf(el)).toContain('profile.twoFactor.helpManager');
    submit(el);
    await settle(fixture);
    expect(profile.startTwoFactor).not.toHaveBeenCalled();

    fill(el, '#tf-pass', 'My-pass-1');
    submit(el);
    await settle(fixture);
    expect(profile.startTwoFactor).toHaveBeenCalledWith('My-pass-1');
    expect(el.querySelector('img')!.getAttribute('src')).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(el.querySelector('[data-testid="secret"]')!.textContent).toContain('JBSW Y3DP');

    fill(el, '#tf-code', ' 123456 ');
    submit(el);
    await settle(fixture);
    expect(profile.confirmTwoFactor).toHaveBeenCalledWith('123456');
    expect(session.user()?.two_factor).toBe(true);
    expect(el.querySelector('[data-testid="recovery-codes"]')!.textContent).toContain(
      'AAAAA-BBBBB',
    );

    clickButton(el, 'profile.twoFactor.saved');
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="recovery-codes"]')).toBeNull();
    expect(textOf(el)).toContain('profile.twoFactor.on');
  });

  it('copies the recovery codes, or says it could not', async () => {
    const { fixture, el, notify } = render();
    fill(el, '#tf-pass', 'My-pass-1');
    submit(el);
    await settle(fixture);
    fill(el, '#tf-code', '123456');
    submit(el);
    await settle(fixture);

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    clickButton(el, 'profile.twoFactor.copy');
    await settle(fixture);
    expect(writeText).toHaveBeenCalledWith('AAAAA-BBBBB\nCCCCC-DDDDD');
    expect(notify.success).toHaveBeenCalledWith('profile.twoFactor.copied');

    writeText.mockRejectedValueOnce(new Error('denied'));
    clickButton(el, 'profile.twoFactor.copy');
    await settle(fixture);
    expect(notify.failed).toHaveBeenCalledWith('profile.twoFactor.copyFailed');
  });

  it('can be left half way', async () => {
    const { fixture, el } = render();
    fill(el, '#tf-pass', 'My-pass-1');
    submit(el);
    await settle(fixture);
    clickButton(el, 'common.cancel');
    fixture.detectChanges();
    expect(el.querySelector('#tf-pass')).not.toBeNull();
  });

  it('turns it off with the password', async () => {
    const { fixture, el, profile, session, notify } = render({ ...manager, two_factor: true });
    fill(el, '#tf-pass', 'My-pass-1');
    submit(el);
    await settle(fixture);
    expect(profile.disableTwoFactor).toHaveBeenCalledWith('My-pass-1');
    expect(session.user()?.two_factor).toBe(false);
    expect(notify.success).toHaveBeenCalledWith('profile.twoFactor.turnedOff');
  });

  it('warns that it cannot be turned on again once the school stopped allowing it', () => {
    const allowed = render({ ...manager, two_factor: true });
    expect(allowed.el.querySelector('[data-testid=school-off]')).toBeNull();
    TestBed.resetTestingModule();
    const { el } = render({ ...manager, two_factor: true, two_factor_allowed: false });
    expect(textOf(el)).toContain('profile.twoFactor.schoolOff');
  });
});
