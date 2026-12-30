import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { NotifyService } from '../../../core/notify.service';
import { manager } from '../../../../testing/fixtures';
import { AuthApiService } from '../../../core/auth-api.service';
import { fill, settle, submit, textOf } from '../../../../testing/providers';
import { ResetPasswordComponent } from './reset-password.component';
import { setupAuthPage, validationError } from '../../../../testing/auth.fixtures';

describe('ResetPasswordComponent', () => {
  const inputs = { token: 'abc', email: 'luis@example.com' };

  it('saves the new password and goes to login', async () => {
    const { fixture, el, router } = setupAuthPage(ResetPasswordComponent, inputs);
    const reset = vi.spyOn(TestBed.inject(AuthApiService), 'resetPassword').mockResolvedValue({});
    expect(textOf(el)).toContain('auth.resetTitle');
    fill(el, '#r-password', 'Long-enough-1');
    fill(el, '#r-confirm', 'Long-enough-1');
    submit(el);
    await settle(fixture);
    expect(reset).toHaveBeenCalledWith({
      token: 'abc',
      email: 'luis@example.com',
      invite: false,
      password: 'Long-enough-1',
      password_confirmation: 'Long-enough-1',
    });
    expect(TestBed.inject(NotifyService).success).toHaveBeenCalledWith('auth.passwordSaved');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('welcomes invited students and logs out whoever was logged in', async () => {
    const { fixture, el, session } = setupAuthPage(ResetPasswordComponent, {
      ...inputs,
      welcome: '1',
    });
    session.user.set(manager);
    vi.spyOn(TestBed.inject(AuthApiService), 'resetPassword').mockResolvedValue({});
    const logout = vi.spyOn(session, 'logout').mockResolvedValue();
    expect(textOf(el)).toContain('auth.welcomeTitle');
    fill(el, '#r-password', 'Long-enough-1');
    fill(el, '#r-confirm', 'Long-enough-1');
    submit(el);
    await settle(fixture);
    expect(logout).toHaveBeenCalled();
  });

  it('shows why a password that follows every rule was refused', async () => {
    const { fixture, el } = setupAuthPage(ResetPasswordComponent, inputs);
    vi.spyOn(TestBed.inject(AuthApiService), 'resetPassword').mockRejectedValue(
      new HttpErrorResponse({ status: 422, error: { errors: { password: ['Leaked before'] } } }),
    );
    fill(el, '#r-password', 'Long-enough-1');
    fill(el, '#r-confirm', 'Long-enough-1');
    submit(el);
    await settle(fixture);
    expect(textOf(el)).toContain('Leaked before');
    expect(el.querySelector('[data-testid=new-link]')).toBeNull();
  });

  it('needs a strong password and shows which rules are missing', async () => {
    const { fixture, el } = setupAuthPage(ResetPasswordComponent, inputs);
    const reset = vi.spyOn(TestBed.inject(AuthApiService), 'resetPassword');
    fill(el, '#r-password', 'longbutweak');
    fill(el, '#r-confirm', 'longbutweak');
    submit(el);
    await settle(fixture);
    expect(reset).not.toHaveBeenCalled();
    const missing = [...el.querySelectorAll('li.text-destructive')].map((li) => li.textContent);
    expect(missing.join(' ')).toContain('auth.passwordRules.uppercase');
    expect(missing.join(' ')).not.toContain('auth.passwordRules.length');
  });

  it('needs the two passwords to match', async () => {
    const { fixture, el } = setupAuthPage(ResetPasswordComponent, inputs);
    const reset = vi.spyOn(TestBed.inject(AuthApiService), 'resetPassword');
    fill(el, '#r-password', 'Long-enough-1');
    fill(el, '#r-confirm', 'Long-enough-2');
    submit(el);
    await settle(fixture);
    expect(reset).not.toHaveBeenCalled();
    expect(textOf(el)).toContain('auth.passwordMismatch');
  });

  it('shows an expired link', async () => {
    const { fixture, el } = setupAuthPage(ResetPasswordComponent, inputs);
    vi.spyOn(TestBed.inject(AuthApiService), 'resetPassword').mockRejectedValue(validationError);
    fill(el, '#r-password', 'Long-enough-1');
    fill(el, '#r-confirm', 'Long-enough-1');
    submit(el);
    await settle(fixture);
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
    // The way on: a new link, for the same email.
    expect(el.querySelector('[data-testid=new-link]')!.getAttribute('href')).toBe(
      '/forgot-password?email=luis@example.com',
    );
  });

  it('reads the welcome flag from the link', () => {
    for (const [value, welcome] of [
      [true, true],
      ['true', true],
      ['0', false],
    ] as const) {
      TestBed.resetTestingModule();
      const { el } = setupAuthPage(ResetPasswordComponent, { ...inputs, welcome: value });
      expect(textOf(el).includes('auth.welcomeTitle')).toBe(welcome);
    }
  });
});
