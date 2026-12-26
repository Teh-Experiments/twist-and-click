import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { authGuard, guestGuard, homeRedirectGuard, roleGuard } from './auth.guard';
import { User } from './session.model';
import { SessionService } from './session.service';

const manager: User = {
  id: 1,
  name: 'Ana',
  email: 'ana@example.com',
  role: 'manager',
  locale: 'es',
};
const student: User = { ...manager, id: 2, role: 'student' };

describe('auth guards', () => {
  let session: SessionService;
  let router: Router;
  const route = {} as ActivatedRouteSnapshot;
  const state = { url: '/manager' } as RouterStateSnapshot;

  const run = (guard: (r: ActivatedRouteSnapshot, s: RouterStateSnapshot) => unknown) =>
    TestBed.runInInjectionContext(() => guard(route, state));
  const urlOf = (result: unknown) => router.serializeUrl(result as UrlTree);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    session = TestBed.inject(SessionService);
    router = TestBed.inject(Router);
  });

  it('sends guests to login and remembers where they were going', () => {
    expect(urlOf(run(authGuard))).toBe('/login?returnUrl=%2Fmanager');
    session.user.set(student);
    expect(run(authGuard)).toBe(true);
  });

  it('keeps logged-in users away from the login page', () => {
    expect(run(guestGuard)).toBe(true);
    session.user.set(manager);
    expect(urlOf(run(guestGuard))).toBe('/manager');
  });

  it('only lets the matching role through', () => {
    session.user.set(student);
    expect(urlOf(run(roleGuard('manager')))).toBe('/student');
    expect(run(roleGuard('student'))).toBe(true);
  });

  it('keeps a manager who still owes two-step login on their profile', () => {
    session.user.set({ ...manager, two_factor_required: true });
    expect(urlOf(run(roleGuard('manager')))).toBe('/profile');
    expect(urlOf(run(homeRedirectGuard))).toBe('/profile');
    expect(urlOf(run(guestGuard))).toBe('/profile');
    // Turned on: the app opens again.
    session.user.set({ ...manager, two_factor: true, two_factor_required: false });
    expect(run(roleGuard('manager'))).toBe(true);
  });

  it('sends guests on a role page to login', () => {
    expect(urlOf(run(roleGuard('manager')))).toBe('/login');
  });

  it('does not keep "/" as the address to return to', () => {
    const atRoot = { url: '/' } as RouterStateSnapshot;
    const result = TestBed.runInInjectionContext(() => authGuard(route, atRoot));
    expect(urlOf(result)).toBe('/login');
  });

  it('sends "/" to the home page of the role', () => {
    expect(urlOf(run(homeRedirectGuard))).toBe('/login');
    session.user.set(manager);
    expect(urlOf(run(homeRedirectGuard))).toBe('/manager');
    session.user.set(student);
    expect(urlOf(run(homeRedirectGuard))).toBe('/student');
  });
});
