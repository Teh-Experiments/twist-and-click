import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Role, School, SessionInfo, User } from './session.model';
import { noteAccount, onAccountNoted, someoneElse } from './signed-in.utils';

/**
 * Holds who is logged in and the basic school information.
 * Loaded once when the app starts, then kept up to date by login/logout.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private checking = false;

  readonly installed = signal(true);
  readonly updateRequired = signal(false);
  readonly demo = signal(false);
  readonly user = signal<User | null>(null);
  readonly school = signal<School | null>(null);
  readonly isManager = computed(() => this.user()?.role === 'manager');
  /** The school's phone and email for its students and teachers; null when it gave neither. */
  readonly contact = computed(() =>
    this.user() && !this.isManager() ? (this.school()?.contact ?? null) : null,
  );

  constructor() {
    onAccountNoted(() => this.leaveToSomeoneElse());
  }

  /**
   * Someone else has logged in, in another tab of this browser: this page
   * would act in their name, so it loads again as theirs.
   */
  leaveToSomeoneElse(): boolean {
    const gone = someoneElse(this.user()?.id);
    if (gone) this.reload();
    return gone;
  }

  async load(): Promise<void> {
    const info = await firstValueFrom(this.http.get<SessionInfo>('api/session'));
    this.installed.set(info.installed);
    this.updateRequired.set(!!info.update_required);
    this.demo.set(!!info.demo);
    this.user.set(info.user);
    if (info.user) noteAccount(info.user.id);
    this.school.set(info.school);
  }

  /** The user, or null when the account asks for a code from its authenticator app next. */
  async login(email: string, password: string, remember: boolean): Promise<User | null> {
    const res = await firstValueFrom(
      this.http.post<{ user?: User; two_factor?: boolean }>('api/auth/login', {
        email,
        password,
        remember,
      }),
    );
    if (!res.user) return null;
    return this.enter(res.user);
  }

  /** The second step of logging in: the app's 6 digits, or a recovery code. */
  async twoFactor(code: string): Promise<User> {
    const res = await firstValueFrom(
      this.http.post<{ user: User }>('api/auth/two-factor', { code }),
    );
    return this.enter(res.user);
  }

  /** The public demo's "Try as" buttons: logs in to a demo account without a password, in the visitor's own copy of the school. */
  async demoLogin(role: Role): Promise<User> {
    const res = await firstValueFrom(this.http.post<{ user: User }>('api/auth/demo', { role }));
    return this.enter(res.user);
  }

  /** Someone has logged in: what the school only tells its own people is asked for now. */
  private enter(user: User): User {
    this.user.set(user);
    noteAccount(user.id);
    // In the demo, the school is now the visitor's own copy.
    if (user.role !== 'manager' || this.demo()) void this.refreshSchool();
    return user;
  }

  private async refreshSchool(): Promise<void> {
    try {
      this.school.set((await firstValueFrom(this.http.get<SessionInfo>('api/session'))).school);
    } catch {
      // The next visit asks again; nothing else depends on it.
    }
  }

  /**
   * The API refuses what is on this page: perhaps, in another tab of the same
   * browser, someone else has logged in since. The page is then theirs to load.
   * Otherwise the school's settings may have changed since this page opened.
   */
  async checkWhoIsHere(): Promise<void> {
    const mine = this.user()?.id;
    if (this.checking || !mine) return;
    this.checking = true;
    try {
      const { user, school } = await firstValueFrom(this.http.get<SessionInfo>('api/session'));
      if (user && user.id !== mine) this.reload();
      // Or the school has switched off what this page is for: then the page says so.
      else if (user) this.school.set(school);
    } catch {
      // The refusal is still said on the page.
    } finally {
      this.checking = false;
    }
  }

  protected reload(): void {
    location.reload();
  }

  /** The language chosen in their profile. */
  async saveLocale(locale: string): Promise<void> {
    const res = await firstValueFrom(this.http.put<{ user: User }>('api/profile', { locale }));
    this.user.set(res.user);
  }

  /**
   * Fails, with the user still there, when they are still logged in. `device`:
   * this browser, when it shows their notifications, to end them too.
   */
  async logout(device: number | null = null): Promise<void> {
    const leave = () =>
      firstValueFrom(this.http.post('api/auth/logout', device === null ? {} : { device }));
    try {
      await leave();
    } catch (err) {
      const status = err instanceof HttpErrorResponse ? err.status : 0;
      // The page had been open too long. This brings a new token and says who is logged in.
      if (status === 419) {
        await this.load();
        if (this.user()) await leave();
      } else if (status !== 401) throw err;
    }
    this.user.set(null);
  }

  forgotPassword(email: string): Promise<unknown> {
    return firstValueFrom(this.http.post('api/auth/forgot-password', { email }));
  }

  resetPassword(data: {
    token: string;
    email: string;
    password: string;
    password_confirmation: string;
    invite?: boolean;
  }): Promise<unknown> {
    return firstValueFrom(this.http.post('api/auth/reset-password', data));
  }

  /**
   * The page each role lands on after login. A manager whose school asks for
   * two-step login, and who has not turned it on yet, only has their profile.
   */
  homeFor(user: User | null): string {
    if (!user) return '/login';
    if (user.two_factor_required) return '/profile';
    return `/${user.role}`;
  }
}
