import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { User } from './session.model';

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
export class ProfileApiService {
  private readonly http = inject(ApiHttpService);

  /** Only what is given changes. */
  async saveDetails(details: Partial<ProfileDetails>): Promise<User> {
    return (await this.http.put<{ user: User }>('profile', details)).user;
  }

  savePassword(change: PasswordChange): Promise<unknown> {
    return this.http.put('profile/password', change);
  }

  /** Two-step login, step 1: a new secret for the authenticator app. */
  async startTwoFactor(current_password: string): Promise<{ secret: string; uri: string }> {
    const res = await this.http.post<{ data: { secret: string; uri: string } }>(
      'profile/two-factor',
      {
        current_password,
      },
    );
    return res.data;
  }

  /** Step 2: the app's first code turns it on and gives the recovery codes, shown once. */
  confirmTwoFactor(code: string): Promise<{ recovery_codes: string[]; user: User }> {
    return this.http.post<{ recovery_codes: string[]; user: User }>('profile/two-factor/confirm', {
      code,
    });
  }

  disableTwoFactor(current_password: string): Promise<unknown> {
    return this.http.deleteWithPassword('profile/two-factor', current_password);
  }
}
