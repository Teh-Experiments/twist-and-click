import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTestApp } from '../../testing/providers';
import { HolidaysApiService } from './holidays-api.service';

describe('HolidaysApiService', () => {
  it('lists, previews and saves holidays', async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const api = TestBed.inject(HolidaysApiService);
    const http = TestBed.inject(HttpTestingController);
    const call = async (promise: Promise<unknown>, method: string, url: string, body?: unknown) => {
      const req = http.expectOne(url);
      expect(req.request.method).toBe(method);
      if (body !== undefined) expect(req.request.body).toEqual(body);
      req.flush({});
      await promise;
    };
    const holiday = { name: 'Christmas', notify: true };
    await call(api.list(), 'GET', 'api/manager/holidays');
    await call(api.create(holiday), 'POST', 'api/manager/holidays', holiday);
    await call(api.update(8, holiday), 'PUT', 'api/manager/holidays/8', holiday);
    await call(api.remove(8), 'DELETE', 'api/manager/holidays/8?notify=0');
    await call(api.remove(8, true), 'DELETE', 'api/manager/holidays/8?notify=1');
    await call(api.removal(8), 'GET', 'api/manager/holidays/preview?holiday_id=8');
    await call(
      api.preview('2026-12-24', '2026-12-25', 8),
      'GET',
      'api/manager/holidays/preview?starts_on=2026-12-24&ends_on=2026-12-25&holiday_id=8',
    );
    await call(
      api.preview('2026-12-24', '2026-12-26'),
      'GET',
      'api/manager/holidays/preview?starts_on=2026-12-24&ends_on=2026-12-26',
    );
    http.verify();
  });
});
