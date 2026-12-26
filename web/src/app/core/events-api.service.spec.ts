import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { provideTestApp } from '../../testing/providers';
import { EventsApiService } from './events-api.service';

describe('EventsApiService', () => {
  let api: EventsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    api = TestBed.inject(EventsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function call<T>(promise: Promise<T>, method: string, url: string, body?: unknown) {
    const req = http.expectOne(url);
    expect(req.request.method).toBe(method);
    if (body !== undefined) expect(req.request.body).toEqual(body);
    req.flush({ ok: url });
    return promise;
  }

  it('reads events as any reader', async () => {
    expect(await call(api.list(), 'GET', 'api/events')).toEqual({ ok: 'api/events' });
    await call(api.get(3), 'GET', 'api/events/3');
    await call(api.seen(), 'POST', 'api/events/seen', {});
    await call(api.preferences({ calendar: false }), 'PUT', 'api/events/preferences', {
      calendar: false,
    });
  });

  it("changes the managers' events", async () => {
    const input = { name: 'X' } as never;
    await call(api.all(), 'GET', 'api/manager/events');
    await call(api.one(2), 'GET', 'api/manager/events/2');
    await call(api.create(input), 'POST', 'api/manager/events', input);
    await call(api.update(2, input), 'PUT', 'api/manager/events/2', input);
    await call(api.remove(2), 'DELETE', 'api/manager/events/2');
    await call(api.duplicate(2), 'POST', 'api/manager/events/2/duplicate', {});
    const dates = [{ starts_on: '2026-12-18', ends_on: null, starts_at: null, ends_at: null }];
    await call(api.conflicts(1, dates), 'POST', 'api/manager/events/conflicts', {
      room_id: 1,
      dates,
    });
  });
});
