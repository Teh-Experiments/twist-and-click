import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { User } from '../../core/session.model';

export interface ProfileDetails {
  name: string;
  email: string;
  locale: string;
  /** Only needed, and only sent, when the email changes. */
  current_password?: string;
}

export interface PasswordChange {
  current_password: string;
  password: string;
  password_confirmation: string;
}

/** The logged-in user's own details and password, for managers and students alike. */
@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);

  async saveDetails(details: Partial<ProfileDetails>): Promise<User> {
    return (await firstValueFrom(this.http.put<{ user: User }>('api/profile', details))).user;
  }

  savePassword(change: PasswordChange): Promise<unknown> {
    return firstValueFrom(this.http.put('api/profile/password', change));
  }

  /** Two-step login, step 1: a new secret for the authenticator app. */
  async startTwoFactor(current_password: string): Promise<{ secret: string; uri: string }> {
    const res = await firstValueFrom(
      this.http.post<{ data: { secret: string; uri: string } }>('api/profile/two-factor', {
        current_password,
      }),
    );
    return res.data;
  }

  /** Step 2: the app's first code turns it on and gives the recovery codes, shown once. */
  confirmTwoFactor(code: string): Promise<{ recovery_codes: string[]; user: User }> {
    return firstValueFrom(
      this.http.post<{ recovery_codes: string[]; user: User }>('api/profile/two-factor/confirm', {
        code,
      }),
    );
  }

  disableTwoFactor(current_password: string): Promise<unknown> {
    return firstValueFrom(
      this.http.delete('api/profile/two-factor', { body: { current_password } }),
    );
  }
}
