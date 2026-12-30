import { manager, school } from '../../testing/fixtures';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { School } from './session.model';
import { SessionService } from './session.service';

describe('SessionService', () => {
  let service: SessionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('loads installation state, user and school', async () => {
    const loading = service.load();
    http.expectOne('api/session').flush({
      installed: true,
      user: {
        ...manager,
        id: 1,
        name: 'Ana',
        email: 'ana@example.com',
        role: 'manager',
        locale: 'es',
      },
      school: school({ name: 'Swing' }),
    });
    await loading;

    expect(service.installed()).toBe(true);
    expect(service.isManager()).toBe(true);
    expect(service.school()?.name).toBe('Swing');
    expect(service.updateRequired()).toBe(false);
  });

  it('loads the page again once someone else has logged in, in another tab', async () => {
    const reload = vi.spyOn(service, 'reload').mockImplementation(() => {});
    const loading = service.load();
    http.expectOne('api/session').flush({
      installed: true,
      user: {
        ...manager,
        id: 1,
        name: 'Ana',
        email: 'ana@example.com',
        role: 'manager',
        locale: 'es',
      },
      school: null,
    });
    await loading;
    const key = localStorage.key(0)!;
    dispatchEvent(new StorageEvent('storage', { key }));
    expect(service.leaveToSomeoneElse()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    localStorage.setItem(key, '2');
    dispatchEvent(new StorageEvent('storage', { key }));
    expect(reload).toHaveBeenCalledOnce();
  });

  it('knows when a new version needs a database update', async () => {
    const loading = service.load();
    http.expectOne('api/session').flush({
      installed: true,
      update_required: true,
      user: null,
      school: null,
    });
    await loading;
    expect(service.updateRequired()).toBe(true);
  });

  it('keeps the user when logging out fails, unless the session had ended', async () => {
    service.user.set({
      ...manager,
      id: 1,
      name: 'Ana',
      email: 'a@example.com',
      role: 'student',
      locale: null,
    });
    const out = service.logout().catch(() => undefined);
    http.expectOne('api/auth/logout').flush(null, { status: 500, statusText: 'Error' });
    await out;
    expect(service.user()).not.toBeNull();

    const ended = service.logout(5);
    const sent = http.expectOne('api/auth/logout');
    expect(sent.request.body).toEqual({ device: 5 });
    sent.flush(null, { status: 401, statusText: 'Unauthorized' });
    await ended;
    expect(service.user()).toBeNull();
  });

  it('logs out with a new token when the page had been open too long', async () => {
    const user = {
      ...manager,
      id: 1,
      name: 'Ana',
      email: 'a@example.com',
      role: 'student',
      locale: null,
    };
    const out = service.logout();
    http.expectOne('api/auth/logout').flush(null, { status: 419, statusText: 'Expired' });
    await Promise.resolve();
    http.expectOne('api/session').flush({ installed: true, user, school: null });
    await new Promise((r) => setTimeout(r));
    http.expectOne('api/auth/logout').flush(null);
    await out;
    expect(service.user()).toBeNull();
  });

  it('loads the page again when someone else has logged in meanwhile, in another tab', async () => {
    const me = {
      ...manager,
      id: 1,
      name: 'Ana',
      email: 'a@example.com',
      role: 'student' as const,
      locale: null,
    };
    const reload = vi
      .spyOn(service as unknown as { reload: () => void }, 'reload')
      .mockImplementation(() => {});
    // Nobody here yet: there is nothing to compare.
    await service.checkWhoIsHere();
    service.user.set(me);
    const answer = async (user: unknown) => {
      // Several refusals at once ask once.
      const checks = [service.checkWhoIsHere(), service.checkWhoIsHere()];
      http.expectOne('api/session').flush({ installed: true, user, school: null });
      await Promise.all(checks);
    };
    await answer(me);
    await answer(null);
    expect(reload).not.toHaveBeenCalled();
    await answer({ ...me, id: 2, role: 'manager' });
    expect(reload).toHaveBeenCalledTimes(1);

    const down = service.checkWhoIsHere();
    http.expectOne('api/session').flush(null, { status: 500, statusText: 'Error' });
    await down;
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('takes the settings of the school again when a page is refused', async () => {
    service.user.set({
      ...manager,
      id: 1,
      name: 'Ana',
      email: 'a@x.com',
      role: 'student',
      locale: null,
    });
    service.school.set({ name: 'Swing', bulletin_board: true } as School);
    const check = service.checkWhoIsHere();
    const school = { name: 'Swing', bulletin_board: false };
    http.expectOne('api/session').flush({ installed: true, user: service.user(), school });
    await check;
    expect(service.school()).toEqual(school);
  });

  it('picks the home page by role', () => {
    expect(service.homeFor(null)).toBe('/login');
    expect(
      service.homeFor({ ...manager, id: 1, name: '', email: '', role: 'student', locale: null }),
    ).toBe('/student');
    expect(
      service.homeFor({ ...manager, id: 1, name: '', email: '', role: 'teacher', locale: null }),
    ).toBe('/teacher');
  });
});

describe('SessionService calls', () => {
  let service: SessionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SessionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('knows the public demo and logs in to its accounts', async () => {
    const loading = service.load();
    http.expectOne('api/session').flush({ installed: true, demo: true, user: null, school: null });
    await loading;
    expect(service.demo()).toBe(true);

    const user = {
      ...manager,
      id: 2,
      name: 'Lucas',
      email: 's@demo.example',
      role: 'student',
      locale: null,
    };
    const login = service.demoLogin('student');
    const req = http.expectOne('api/auth/demo');
    expect(req.request.body).toEqual({ role: 'student' });
    req.flush({ user });
    expect(await login).toEqual(user);
    expect(service.user()).toEqual(user);

    // The school's phone is only told to those who are logged in, so it is asked for now.
    expect(service.contact()).toBeNull();
    const contact = { phone: '600', email: null };
    http.expectOne('api/session').flush({ school: { name: 'Swing', contact } });
    await new Promise((r) => setTimeout(r));
    expect(service.contact()).toEqual(contact);
  });

  it('shows the school of the copy a demo manager enters', async () => {
    service.demo.set(true);
    const user = {
      ...manager,
      id: 1,
      name: 'Marta',
      email: 'm@demo.example',
      role: 'manager',
      locale: null,
    };
    const login = service.demoLogin('manager');
    http.expectOne('api/auth/demo').flush({ user });
    await login;
    http.expectOne('api/session').flush({ school: { name: 'My copy' } });
    await new Promise((r) => setTimeout(r));
    expect(service.school()?.name).toBe('My copy');
  });

  it('logs in even when the school does not answer', async () => {
    const user = {
      ...manager,
      id: 2,
      name: 'Lucas',
      email: 's@demo.example',
      role: 'teacher',
      locale: null,
    };
    const login = service.demoLogin('teacher');
    http.expectOne('api/auth/demo').flush({ user });
    await login;
    http.expectOne('api/session').flush(null, { status: 500, statusText: 'Error' });
    await new Promise((r) => setTimeout(r));
    expect(service.user()).toEqual(user);
    expect(service.contact()).toBeNull();
  });

  it('logs in and keeps the user', async () => {
    const user = {
      ...manager,
      id: 1,
      name: 'Ana',
      email: 'a@example.com',
      role: 'manager',
      locale: null,
    };
    const login = service.login('a@example.com', 'secret', true);
    const req = http.expectOne('api/auth/login');
    expect(req.request.body).toEqual({
      email: 'a@example.com',
      password: 'secret',
      remember: true,
    });
    req.flush({ user });
    expect(await login).toEqual(user);
    expect(service.user()).toEqual(user);
  });

  it('waits for the code when the account uses an authenticator app', async () => {
    const user = {
      ...manager,
      id: 1,
      name: 'Ana',
      email: 'a@example.com',
      role: 'manager',
      locale: null,
    };
    const login = service.login('a@example.com', 'secret', false);
    http.expectOne('api/auth/login').flush({ two_factor: true });
    expect(await login).toBeNull();
    expect(service.user()).toBeNull();

    const code = service.twoFactor('123456');
    const req = http.expectOne('api/auth/two-factor');
    expect(req.request.body).toEqual({ code: '123456' });
    req.flush({ user });
    expect(await code).toEqual(user);
    expect(service.user()).toEqual(user);
  });

  it('saves the language chosen in the profile', async () => {
    const user = {
      ...manager,
      id: 2,
      name: 'Ana',
      email: 'a@example.com',
      role: 'student' as const,
      locale: 'es',
    };
    const saved = service.saveLocale('fr');
    const req = http.expectOne('api/profile');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({ locale: 'fr' });
    req.flush({ user: { ...user, locale: 'fr' } });
    await saved;
    expect(service.user()?.locale).toBe('fr');
  });

  it('asks for a reset link and sets a new password', async () => {
    const forgot = service.forgotPassword('a@example.com');
    http.expectOne('api/auth/forgot-password').flush({});
    await forgot;
    const data = {
      token: 't',
      email: 'a@example.com',
      password: 'p',
      password_confirmation: 'p',
      invite: true,
    };
    const reset = service.resetPassword(data);
    const req = http.expectOne('api/auth/reset-password');
    expect(req.request.body).toEqual(data);
    req.flush({});
    await reset;
  });

  it('sends managers to their home, or to their profile while two-step login is owed', () => {
    expect(service.homeFor(manager)).toBe('/manager');
    expect(service.homeFor({ ...manager, two_factor_required: true })).toBe('/profile');
  });
});
