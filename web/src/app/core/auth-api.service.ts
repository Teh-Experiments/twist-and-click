import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { Role, SessionInfo, User } from './session.model';

/** Logging in and out, and a forgotten password. SessionService keeps who is logged in. */
@Injectable({ providedIn: 'root' })
export class AuthApiService {
  private readonly http = inject(ApiHttpService);

  /** Who is logged in, if anyone, and the school. */
  session = () => this.http.get<SessionInfo>('session');
  /** The user, or `two_factor` when the account asks for a code next. */
  login = (email: string, password: string, remember: boolean) =>
    this.http.post<{ user?: User; two_factor?: boolean }>('auth/login', {
      email,
      password,
      remember,
    });
  twoFactor = (code: string) => this.http.post<{ user: User }>('auth/two-factor', { code });
  demoLogin = (role: Role) => this.http.post<{ user: User }>('auth/demo', { role });
  /** `device`: this browser, when it shows their notifications, to end them too. */
  logout = (device: number | null) =>
    this.http.post<void>('auth/logout', device === null ? {} : { device });
  forgotPassword = (email: string) => this.http.post<unknown>('auth/forgot-password', { email });
  resetPassword = (data: {
    token: string;
    email: string;
    password: string;
    password_confirmation: string;
    invite?: boolean;
  }) => this.http.post<unknown>('auth/reset-password', data);
}
