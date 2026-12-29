import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../../../core/language.service';
import { manager, studentUser } from '../../../../testing/fixtures';
import { fill, settle, submit, textOf } from '../../../../testing/providers';
import { LoginComponent } from './login.component';
import { authSchool, setupAuthPage, validationError } from '../../../../testing/auth.fixtures';

describe('LoginComponent', () => {
  afterEach(() => history.replaceState(null, ''));

  it('logs in and goes to the home page of the role', async () => {
    const { fixture, el, session, router } = setupAuthPage(LoginComponent);
    const login = vi.spyOn(session, 'login').mockResolvedValue(manager);
    const use = vi.spyOn(TestBed.inject(LanguageService), 'use').mockResolvedValue(true);
    fill(el, '#l-email', 'ana@example.com');
    fill(el, '#l-password', 'secret');
    submit(el);
    await settle(fixture);
    expect(login).toHaveBeenCalledWith('ana@example.com', 'secret', true);
    expect(use).toHaveBeenCalledWith('es', false);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/manager');
  });

  it('asks for the code from the authenticator app after the password', async () => {
    const { fixture, el, session, router } = setupAuthPage(LoginComponent);
    vi.spyOn(session, 'login').mockResolvedValue(null);
    const twoFactor = vi.spyOn(session, 'twoFactor').mockResolvedValue(manager);
    fill(el, '#l-email', 'ana@example.com');
    fill(el, '#l-password', 'secret');
    submit(el);
    await settle(fixture);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(el.querySelector('#l-password')).toBeNull();
    expect(textOf(el)).toContain('auth.twoFactor.codeHelp');
    expect(el.querySelector('#l-code:focus')).not.toBeNull();
    // A recovery code has letters too, which a phone's number pad can't type.
    expect(el.querySelector('#l-code')!.getAttribute('inputmode')).toBeNull();

    submit(el);
    await settle(fixture);
    expect(twoFactor).not.toHaveBeenCalled();
    fill(el, '#l-code', ' 123456 ');
    submit(el);
    await settle(fixture);
    expect(twoFactor).toHaveBeenCalledWith('123456');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/manager');
  });

  it('goes back to email and password from the code step', async () => {
    const { fixture, el, session } = setupAuthPage(LoginComponent);
    vi.spyOn(session, 'login').mockResolvedValue(null);
    fill(el, '#l-email', 'ana@example.com');
    fill(el, '#l-password', 'secret');
    submit(el);
    await settle(fixture);
    const back = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('auth.twoFactor.back'),
    )!;
    back.click();
    fixture.detectChanges();
    expect(el.querySelector('#l-password')).not.toBeNull();
  });

  it('returns to the page the user was going to', async () => {
    const { fixture, el, session, router } = setupAuthPage(LoginComponent, {
      returnUrl: '/manager/stats',
    });
    vi.spyOn(session, 'login').mockResolvedValue(studentUser);
    fill(el, '#l-email', 'luis@example.com');
    fill(el, '#l-password', 'secret');
    submit(el);
    await settle(fixture);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/manager/stats');
  });

  it('ignores return addresses outside the app', async () => {
    const { fixture, el, session, router } = setupAuthPage(LoginComponent, {
      returnUrl: 'https://example.com',
    });
    vi.spyOn(session, 'login').mockResolvedValue(studentUser);
    fill(el, '#l-email', 'luis@example.com');
    fill(el, '#l-password', 'secret');
    submit(el);
    await settle(fixture);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/student');
  });

  it('goes home when the address to return to is the login page itself', async () => {
    const { fixture, el, session, router } = setupAuthPage(LoginComponent, {
      returnUrl: '/login?returnUrl=%2Fmanager',
    });
    vi.spyOn(session, 'login').mockResolvedValue(studentUser);
    fill(el, '#l-email', 'luis@example.com');
    fill(el, '#l-password', 'secret');
    submit(el);
    await settle(fixture);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/student');
  });

  it('does not send an incomplete form', async () => {
    const { fixture, el, session } = setupAuthPage(LoginComponent);
    const login = vi.spyOn(session, 'login');
    submit(el);
    await settle(fixture);
    expect(login).not.toHaveBeenCalled();
  });

  it('shows why the login failed', async () => {
    const { fixture, el, session } = setupAuthPage(LoginComponent);
    vi.spyOn(session, 'login').mockRejectedValue(validationError);
    fill(el, '#l-email', 'ana@example.com');
    fill(el, '#l-password', 'wrong');
    submit(el);
    await settle(fixture);
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('do not match');
  });

  it('offers the demo accounts only on the public demo', async () => {
    const { fixture, el, session, router } = setupAuthPage(LoginComponent);
    expect(el.querySelector('[data-testid="demo"]')).toBeNull();

    session.demo.set(true);
    fixture.detectChanges();
    const tryAs = vi.spyOn(session, 'demoLogin').mockResolvedValue(studentUser);
    const buttons = el.querySelectorAll<HTMLButtonElement>('[data-testid="demo"] button');
    expect(textOf(el)).toContain('auth.demo.intro');
    // Nobody has a password there.
    expect(el.querySelector('form')).toBeNull();
    buttons[1].click();
    await settle(fixture);
    expect(tryAs).toHaveBeenCalledWith('student');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/student');

    tryAs.mockRejectedValue(
      new HttpErrorResponse({ status: 503, error: { message: 'The demo is starting again.' } }),
    );
    buttons[0].click();
    await settle(fixture);
    expect(tryAs).toHaveBeenLastCalledWith('manager');
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('starting again');

    tryAs.mockResolvedValue({ ...studentUser, role: 'teacher' });
    buttons[2].click();
    await settle(fixture);
    expect(tryAs).toHaveBeenLastCalledWith('teacher');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/teacher');
  });

  it('links to the source code once there is an address', () => {
    const { fixture, el, session } = setupAuthPage(LoginComponent);
    expect(textOf(el)).not.toContain('common.sourceCode');
    session.school.set({ ...authSchool, source_url: 'https://example.com/code' });
    fixture.detectChanges();
    const link = el.querySelector<HTMLAnchorElement>('a[target="_blank"]')!;
    expect(textOf(link)).toContain('common.sourceCode');
    expect(link.getAttribute('href')).toBe('https://example.com/code');
  });

  it('welcomes the manager after installation with their email filled in', () => {
    history.replaceState({ email: 'new@example.com' }, '');
    const { el } = setupAuthPage(LoginComponent);
    expect(textOf(el)).toContain('auth.justInstalled');
    expect(el.querySelector<HTMLInputElement>('#l-email')!.value).toBe('new@example.com');
  });
});
