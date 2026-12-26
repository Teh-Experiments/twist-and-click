import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { InstallRequest, InstallService } from './install.service';

describe('InstallService', () => {
  let service: InstallService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(InstallService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the server requirements and where the setup code is', async () => {
    const status = { requirements: [{ key: 'php', ok: true }], code_folder: 'api/x.txt' };
    const result = service.status();
    http.expectOne('api/install/status').flush(status);
    expect(await result).toEqual(status);
  });

  it.each([
    ['the configuration comes back', 'APP_KEY=base64:abc', null, true],
    ['another file of api/ comes back', null, '{"name": "twist-and-click/api"}', true],
    ['the hosting refuses both', null, null, false],
    // A hosting that answers every address with the app's own page.
    ['what comes back is some other page', '<app-root></app-root>', '<app-root></app-root>', false],
  ])('asks for two files of api/ as a visitor would: %s', async (_case, env, composer, open) => {
    const result = service.privateFilesOpen();
    const answer = (url: string, body: string | null) => {
      const call = http.expectOne(url);
      expect(call.request.responseType).toBe('text');
      if (body === null) call.flush('Forbidden', { status: 403, statusText: 'Forbidden' });
      else call.flush(body);
    };
    answer('api/.env', env);
    answer('api/composer.json', composer);
    expect(await result).toBe(open);
  });

  it('checks the setup code', async () => {
    const result = service.checkCode('ABCD');
    const req = http.expectOne('api/install/code');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ setup_code: 'ABCD' });
    req.flush(null);
    await result;
  });

  it('tries the database', async () => {
    const db = { host: 'localhost' } as InstallRequest['db'];
    const result = service.checkDatabase('ABCD', db);
    const req = http.expectOne('api/install/database');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ setup_code: 'ABCD', db });
    req.flush(null);
    await result;
  });

  it('installs the school', async () => {
    const request = { school_name: 'Swing Lab' } as InstallRequest;
    const result = service.install(request);
    const req = http.expectOne('api/install');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(request);
    req.flush({});
    await result;
  });
});
