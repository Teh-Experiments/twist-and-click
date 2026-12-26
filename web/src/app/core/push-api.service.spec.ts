import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PushApiService } from './push-api.service';

describe('PushApiService', () => {
  const address = { endpoint: 'https://x', public_key: 'p', auth_token: 'a' };
  const ways = { push: true, email: true };

  it.each<[string, (a: PushApiService) => Promise<unknown>, string, string, unknown]>([
    ['status', (a) => a.status(), 'GET', 'api/push', null],
    ['addDevice', (a) => a.addDevice(address), 'POST', 'api/push/devices', address],
    ['removeDevice', (a) => a.removeDevice(5), 'DELETE', 'api/push/devices/5', null],
    [
      'choose',
      (a) => a.choose('spots', ways),
      'PUT',
      'api/push/choices',
      { group: 'spots', ...ways },
    ],
    ['test', (a) => a.test(), 'POST', 'api/push/test', {}],
  ])('%s', async (_name, run, method, url, body) => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const answer = run(TestBed.inject(PushApiService));
    const sent = http.expectOne(url);
    expect([sent.request.method, sent.request.body]).toEqual([method, body]);
    sent.flush({ ok: true });
    expect(await answer).toEqual({ ok: true });
    http.verify();
  });
});
