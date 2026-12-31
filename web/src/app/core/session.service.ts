import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthApiService } from './auth-api.service';
import { ProfileApiService } from './profile-api.service';
import { Role, School, User } from './session.model';
import { noteAccount, onAccountNoted, someoneElse } from './signed-in.utils';

/**
 * Holds who is logged in and the basic school information.
 * Loaded once when the app starts, then kept up to date by login/logout.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly api = inject(AuthApiService);
  private readonly profile = inject(ProfileApiService);
  private checking = false;

  readonly installed = signal(true);
  readonly updateRequired = signal(false);
  /** Why the app could not ask who is logged in when it opened: nobody knows, which is not the same as nobody. */
  readonly unknown = signal<unknown>(null);
  readonly demo = signal(false);
  readonly user = signal<User | null>(null);
  readonly school = signal<School | null>(null);
  /** ISO 4217 code of the money prices are in. */
  readonly currency = computed(() => this.school()?.currency ?? 'EUR');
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
    const info = await this.api.session();
    this.installed.set(info.installed);
    this.updateRequired.set(!!info.update_required);
    this.demo.set(!!info.demo);
    this.user.set(info.user);
    if (info.user) noteAccount(info.user.id);
    this.school.set(info.school);
  }

  /** The user, or null when the account asks for a code from its authenticator app next. */
  async login(email: string, password: string, remember: boolean): Promise<User | null> {
    const { user } = await this.api.login(email, password, remember);
    return user ? this.enter(user) : null;
  }

  /** The second step of logging in: the app's 6 digits, or a recovery code. */
  async twoFactor(code: string): Promise<User> {
    return this.enter((await this.api.twoFactor(code)).user);
  }

  /** The public demo's "Try as" buttons: logs in to a demo account without a password, in the visitor's own copy of the school. */
  async demoLogin(role: Role): Promise<User> {
    return this.enter((await this.api.demoLogin(role)).user);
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
      this.school.set((await this.api.session()).school);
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
      const { user, school } = await this.api.session();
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
    this.user.set(await this.profile.saveDetails({ locale }));
  }

  /**
   * Fails, with the user still there, when they are still logged in. `device`:
   * this browser, when it shows their notifications, to end them too.
   */
  async logout(device: number | null = null): Promise<void> {
    try {
      await this.api.logout(device);
    } catch (err) {
      const status = err instanceof HttpErrorResponse ? err.status : 0;
      // The page had been open too long. This brings a new token and says who is logged in.
      if (status === 419) {
        await this.load();
        if (this.user()) await this.api.logout(device);
      } else if (status !== 401) throw err;
    }
    this.user.set(null);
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
