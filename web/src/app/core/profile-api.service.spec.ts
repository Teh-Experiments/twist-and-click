import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { manager } from '../../testing/fixtures';
import { ProfileApiService } from './profile-api.service';

describe('ProfileApiService', () => {
  let service: ProfileApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProfileApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('saves the details and returns the updated user', async () => {
    const details = { name: 'Ana', email: 'ana@example.com', locale: 'en' };
    const result = service.saveDetails(details);
    const req = http.expectOne('api/profile');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(details);
    req.flush({ user: manager });
    expect(await result).toEqual(manager);
  });

  it('changes the password', async () => {
    const change = { current_password: 'a', password: 'b', password_confirmation: 'b' };
    const result = service.savePassword(change);
    const req = http.expectOne('api/profile/password');
    expect(req.request.method).toBe('PUT');
    req.flush({});
    await result;
  });

  it('starts two-step login with the password', async () => {
    const started = { secret: 'ABC', uri: 'otpauth://totp/x' };
    const result = service.startTwoFactor('My-pass-1');
    const req = http.expectOne({ method: 'POST', url: 'api/profile/two-factor' });
    expect(req.request.body).toEqual({ current_password: 'My-pass-1' });
    req.flush({ data: started });
    expect(await result).toEqual(started);
  });
});
