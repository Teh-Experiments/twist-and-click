import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideTestApp } from '../../testing/providers';
import { TermChangeApiService } from './term-change-api.service';

describe('TermChangeApiService', () => {
  it('loads the guide, marks who goes on, enrols them and copies enrolments', async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const api = TestBed.inject(TermChangeApiService);
    const http = TestBed.inject(HttpTestingController);
    const call = async (promise: Promise<unknown>, method: string, url: string, body?: unknown) => {
      const req = http.expectOne(url);
      expect(req.request.method).toBe(method);
      if (body !== undefined) expect(req.request.body).toEqual(body);
      req.flush({});
      await promise;
    };
    await call(api.load(), 'GET', 'api/manager/term-change');
    await call(api.mark(7, 20, null), 'PUT', 'api/manager/term-change/7/students/20', {
      going_on: null,
    });
    await call(api.enrol(7), 'POST', 'api/manager/term-change/7/enrol');
    await call(api.renewable(7, 6), 'GET', 'api/manager/terms/7/renewable?from_term_id=6');
    const some = { from_term_id: 6, student_ids: [20] };
    await call(api.renew(7, some), 'POST', 'api/manager/terms/7/renew', some);
    http.verify();
  });
});
