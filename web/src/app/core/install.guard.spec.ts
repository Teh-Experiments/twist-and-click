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
import { installedGuard, notInstalledGuard } from './install.guard';
import { SessionService } from './session.service';

describe('install guards', () => {
  let session: SessionService;
  let router: Router;
  const run = (guard: (r: ActivatedRouteSnapshot, s: RouterStateSnapshot) => unknown) =>
    TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url: '/' } as RouterStateSnapshot),
    );
  const urlOf = (result: unknown) => router.serializeUrl(result as UrlTree);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    session = TestBed.inject(SessionService);
    router = TestBed.inject(Router);
  });

  it('sends everything to the wizard before installation', () => {
    session.installed.set(false);
    expect(urlOf(run(installedGuard))).toBe('/install');
    expect(run(notInstalledGuard)).toBe(true);
  });

  it('goes nowhere while nobody knows who is logged in', async () => {
    session.unknown.set(new Error('offline'));
    const waited = new Promise((done) => setTimeout(done, 20, 'waiting'));
    expect(await Promise.race([run(installedGuard), waited])).toBe('waiting');
  });

  it('closes the wizard after installation', () => {
    session.installed.set(true);
    expect(run(installedGuard)).toBe(true);
    expect(urlOf(run(notInstalledGuard))).toBe('/');
  });
});
