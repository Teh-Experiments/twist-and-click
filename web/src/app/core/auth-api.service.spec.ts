import { itCalls } from '../../testing/api-calls';
import { AuthApiService } from './auth-api.service';

describe('AuthApiService', () => {
  const login = { email: 'a@example.com', password: 'secret', remember: true };
  const reset = {
    token: 't',
    email: 'a@example.com',
    password: 'p',
    password_confirmation: 'p',
    invite: true,
  };

  itCalls(AuthApiService, [
    ['session', (a) => a.session(), 'GET', 'session'],
    ['login', (a) => a.login('a@example.com', 'secret', true), 'POST', 'auth/login', login],
    ['twoFactor', (a) => a.twoFactor('123456'), 'POST', 'auth/two-factor', { code: '123456' }],
    ['demoLogin', (a) => a.demoLogin('student'), 'POST', 'auth/demo', { role: 'student' }],
    ['logout', (a) => a.logout(null), 'POST', 'auth/logout', {}],
    ['logout with its device', (a) => a.logout(5), 'POST', 'auth/logout', { device: 5 }],
    [
      'forgotPassword',
      (a) => a.forgotPassword('a@example.com'),
      'POST',
      'auth/forgot-password',
      { email: 'a@example.com' },
    ],
    ['resetPassword', (a) => a.resetPassword(reset), 'POST', 'auth/reset-password', reset],
  ]);
});
