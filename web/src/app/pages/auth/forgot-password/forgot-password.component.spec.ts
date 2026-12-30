import { fill, settle, submit, textOf } from '../../../../testing/providers';
import { ForgotPasswordComponent } from './forgot-password.component';
import { setupAuthPage, validationError } from '../../../../testing/auth.fixtures';

describe('ForgotPasswordComponent', () => {
  it('sends the link and says so', async () => {
    const { fixture, el, session } = setupAuthPage(ForgotPasswordComponent);
    const forgot = vi.spyOn(session, 'forgotPassword').mockResolvedValue({});
    expect(textOf(el)).toContain('auth.forgotHelp');
    fill(el, '#f-email', 'ana@example.com');
    submit(el);
    await settle(fixture);
    expect(forgot).toHaveBeenCalledWith('ana@example.com');
    expect(textOf(el)).toContain('auth.forgotSent');
  });

  it('has the email filled in when the address brings one', async () => {
    const { el } = setupAuthPage(ForgotPasswordComponent, { email: 'ana@example.com' });
    expect(el.querySelector<HTMLInputElement>('#f-email')!.value).toBe('ana@example.com');
  });

  it('needs a valid email', async () => {
    const { fixture, el, session } = setupAuthPage(ForgotPasswordComponent);
    const forgot = vi.spyOn(session, 'forgotPassword');
    fill(el, '#f-email', 'not an email');
    submit(el);
    await settle(fixture);
    expect(forgot).not.toHaveBeenCalled();
  });

  it('shows errors', async () => {
    const { fixture, el, session } = setupAuthPage(ForgotPasswordComponent);
    vi.spyOn(session, 'forgotPassword').mockRejectedValue(validationError);
    fill(el, '#f-email', 'ana@example.com');
    submit(el);
    await settle(fixture);
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
  });
});
