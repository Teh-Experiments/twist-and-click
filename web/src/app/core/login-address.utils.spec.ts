import { isLoginPage } from './login-address.utils';

describe('isLoginPage', () => {
  it('knows the login page, whatever its address carries', () => {
    expect(isLoginPage('/login')).toBe(true);
    expect(isLoginPage('/login?returnUrl=%2Fmanager')).toBe(true);
  });

  it('leaves other pages alone', () => {
    expect(isLoginPage('/manager?from=/login')).toBe(false);
    expect(isLoginPage('/login-help')).toBe(false);
  });
});
