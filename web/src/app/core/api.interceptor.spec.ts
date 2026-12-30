import { manager } from '../../testing/fixtures';
import { Dialog } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { mockNotify } from '../../testing/providers';
import { apiInterceptor } from './api.interceptor';
import { SessionService } from './session.service';

describe('apiInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let session: SessionService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    session = TestBed.inject(SessionService);
  });

  afterEach(() => backend.verify());

  it('switches to the update screen when the database needs updating', async () => {
    const call = firstValueFrom(http.get('api/manager/dashboard')).catch(() => undefined);
    const req = backend.expectOne('api/manager/dashboard');
    expect(req.request.headers.get('Accept')).toBe('application/json');
    req.flush({ update_required: true }, { status: 503, statusText: 'Service Unavailable' });
    await call;
    expect(session.updateRequired()).toBe(true);
  });

  it('sends nothing from a page of someone who is no longer the one logged in', () => {
    const gone = vi.spyOn(session, 'leaveToSomeoneElse').mockReturnValue(true);
    const done = vi.fn();
    http.put('api/profile', {}).subscribe({ next: done, error: done });
    backend.expectNone('api/profile');
    expect(done).not.toHaveBeenCalled();
    // Looking, and logging in or out, still work.
    http.get('api/manager/dashboard').subscribe();
    http.post('api/auth/login', {}).subscribe();
    backend.expectOne('api/manager/dashboard').flush({});
    backend.expectOne('api/auth/login').flush({});
    gone.mockReturnValue(false);
    http.put('api/profile', {}).subscribe();
    backend.expectOne('api/profile').flush({});
  });

  it('ignores other 503 errors', async () => {
    const call = firstValueFrom(http.get('api/manager/dashboard')).catch(() => undefined);
    backend
      .expectOne('api/manager/dashboard')
      .flush({ message: 'Down' }, { status: 503, statusText: 'Service Unavailable' });
    await call;
    expect(session.updateRequired()).toBe(false);
  });
});

describe('apiInterceptor and expired sessions', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let session: SessionService;
  let router: Router;
  const notify = mockNotify();

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        notify.provider,
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    session = TestBed.inject(SessionService);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    session.user.set({
      ...manager,
      id: 1,
      name: 'Ana',
      email: 'a@example.com',
      role: 'manager',
      locale: null,
    });
  });

  afterEach(() => backend.verify());

  const fail = async (url: string, status: number) => {
    const call = firstValueFrom(http.get(url)).catch((e: unknown) => e);
    backend.expectOne(url).flush({}, { status, statusText: 'Error' });
    return call;
  };

  it('sends the user to login when the session has ended', async () => {
    await fail('api/manager/students', 401);
    expect(session.user()).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/' } });
  });

  it('keeps the page to return to when several requests fail', async () => {
    const url = vi.spyOn(router, 'url', 'get').mockReturnValue('/manager/students');
    await fail('api/manager/students', 401);
    url.mockReturnValue('/login?returnUrl=%2Fmanager%2Fstudents');
    await fail('api/manager/terms', 401);
    expect(router.navigate).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { returnUrl: '/manager/students' },
    });
  });

  it('closes the open dialogs, which would cover the login page', async () => {
    const closeAll = vi.spyOn(TestBed.inject(Dialog), 'closeAll');
    await fail('api/manager/students', 500);
    expect(closeAll).not.toHaveBeenCalled();
    await fail('api/manager/students', 401);
    expect(closeAll).toHaveBeenCalled();
  });

  it('says in the public demo that the copy is gone', async () => {
    session.demo.set(true);
    await fail('api/manager/students', 401);
    await fail('api/manager/terms', 401);
    expect(notify.mock.info).toHaveBeenCalledTimes(1);
    expect(notify.mock.info).toHaveBeenCalledWith('demo.expired');
  });

  it('looks at who is logged in when the API refuses, unless the demo keeps it closed', async () => {
    const check = vi.spyOn(session, 'checkWhoIsHere').mockResolvedValue();
    await fail('api/student/classes', 403);
    expect(check).toHaveBeenCalledTimes(1);
    const call = firstValueFrom(http.get('api/manager/system')).catch(() => undefined);
    backend
      .expectOne('api/manager/system')
      .flush({ demo_locked: true }, { status: 403, statusText: 'Forbidden' });
    await call;
    expect(check).toHaveBeenCalledTimes(1);
  });

  it('leaves failed logins to the login page', async () => {
    await fail('api/auth/login', 401);
    await fail('api/session', 401);
    expect(session.user()).not.toBeNull();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('does not add API headers to other requests', async () => {
    const call = firstValueFrom(http.get('guides/es/manager.html'));
    const req = backend.expectOne('guides/es/manager.html');
    expect(req.request.headers.has('X-Requested-With')).toBe(false);
    req.flush({});
    await call;
  });

  it('asks for the interface language', async () => {
    document.documentElement.lang = 'en';
    const call = firstValueFrom(http.get('api/session'));
    const req = backend.expectOne('api/session');
    expect(req.request.headers.get('Accept-Language')).toBe('en');
    req.flush({});
    await call;
    document.documentElement.lang = '';
    const again = firstValueFrom(http.get('api/session'));
    const second = backend.expectOne('api/session');
    expect(second.request.headers.get('Accept-Language')).toBe('es');
    second.flush({});
    await again;
  });

  it('passes other errors through', async () => {
    const err = await fail('api/manager/students', 500);
    expect(err).toBeInstanceOf(HttpErrorResponse);
    expect(session.user()).not.toBeNull();
  });
});
